-- Rattrapage : retrouver les mots écrits ailleurs, à partir des versions.
--
-- POURQUOI
--
-- Jusqu'à la migration `migration-activite-tous-projets.sql`, les mots
-- écrits sur un roman non actif n'étaient enregistrés nulle part dans le
-- calendrier d'activité. Le passé semblait donc perdu.
--
-- Il ne l'est pas tout à fait. L'éditeur prend des instantanés de chaque
-- chapitre — la table `chapter_versions` — et chacun porte son nombre de
-- mots et sa date. En parcourant ces instantanés chapitre par chapitre,
-- la différence entre deux versions successives donne les mots écrits
-- entre elles. C'est exactement ce que le déclencheur aurait enregistré
-- s'il avait regardé ailleurs que le roman actif.
--
-- CE QUE CE SCRIPT FAIT
--
-- Il ne touche QUE la colonne `words_other`, et seulement pour les romans
-- qui ne sont pas actifs. Les mots du roman actif sont déjà comptés par
-- ailleurs : les recompter ici les doublerait.
--
-- Il est sans danger à relancer : la valeur est posée, pas ajoutée, et
-- seule la plus grande des deux est conservée.
--
-- CE QU'IL NE PEUT PAS FAIRE
--
-- Retrouver ce dont il n'existe aucun instantané. Un chapitre écrit d'une
-- traite sans qu'aucune version n'ait été prise ne laisse qu'une seule
-- ligne : son texte entier est alors attribué au jour de cet instantané,
-- et non réparti sur les jours réels d'écriture. Le total est juste, la
-- répartition peut être approximative.

WITH deltas AS (
  SELECT
    v.user_id,
    v.created_at::date AS jour,
    -- Les mots gagnés depuis l'instantané précédent du même chapitre.
    -- Le tout premier n'a pas de prédécesseur : son contenu entier compte.
    GREATEST(
      v.word_count - COALESCE(
        LAG(v.word_count) OVER (PARTITION BY v.chapter_id ORDER BY v.created_at),
        0
      ),
      0
    ) AS delta
  FROM public.chapter_versions v
  JOIN public.chapters c ON c.id = v.chapter_id
  JOIN public.novels   n ON n.id = c.novel_id
  -- Uniquement les romans NON actifs : le roman actif est déjà compté.
  WHERE NOT COALESCE(n.is_active, false)
),
par_jour AS (
  SELECT user_id, jour, SUM(delta)::int4 AS mots
  FROM deltas
  GROUP BY user_id, jour
  HAVING SUM(delta) > 0
)
INSERT INTO public.daily_activity (user_id, date, words_other)
SELECT user_id, jour, mots FROM par_jour
ON CONFLICT (user_id, date) DO UPDATE
  SET words_other = GREATEST(
        public.daily_activity.words_other,
        EXCLUDED.words_other
      ),
      updated_at = now();

-- Pour voir ce que le rattrapage a retrouvé, mois par mois :
--
--   SELECT to_char(date, 'YYYY-MM') AS mois,
--          SUM(words_written) AS roman_actif,
--          SUM(words_other)   AS ailleurs
--   FROM public.daily_activity
--   GROUP BY 1 ORDER BY 1 DESC;
