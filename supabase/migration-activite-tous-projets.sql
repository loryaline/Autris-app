-- Migration : le calendrier d'activité compte TOUS les projets.
--
-- LE DÉFAUT
--
-- Cinq déclencheurs nourrissent le calendrier d'activité. Quatre comptent
-- le travail quel que soit le projet — fiches d'univers, post-its, jalons,
-- chapitrage et scènes. Le cinquième, celui des mots écrits, était le seul
-- à exiger que le roman soit actif.
--
-- Conséquence, vue sur un vrai tableau de bord : écrire plusieurs jours de
-- suite sur un projet secondaire n'ajoutait aucun mot au calendrier, alors
-- que la moindre retouche de planification sur ce même projet s'y
-- inscrivait. Les journées s'allumaient donc en pastille de planification
-- sans jamais compter comme des jours d'écriture, et le total de mots du
-- mois ignorait une partie du travail réellement fait.
--
-- Deux portées différentes dans la même carte, et la plus restrictive
-- appliquée précisément à ce qui compte le plus : les mots.
--
-- LA CORRECTION
--
-- Le compteur de mots adopte la règle des quatre autres : il compte ce qui
-- est écrit, où que ce soit. Le calendrier redevient ce qu'il annonce —
-- l'activité de l'autrice, pas celle d'un seul roman.
--
-- Ce que cette migration NE fait pas : effacer ou recalculer l'historique.
-- Les journées déjà enregistrées gardent leurs chiffres ; les mots écrits
-- hors du roman actif avant aujourd'hui restent perdus, faute de trace.
-- Seules les journées à venir suivent la nouvelle règle.

-- ---------------------------------------------------------------------------
-- Les mots : tous les romans, actif ou non.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_daily_writing_chapter()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  delta int4;
BEGIN
  IF NEW.word_count IS NULL THEN RETURN NEW; END IF;

  -- Plus de filtre sur le roman actif : on écrit aussi ailleurs, et ce
  -- travail-là compte autant. C'est d'ailleurs déjà la règle des quatre
  -- autres déclencheurs du calendrier.

  -- Delta NET : on autorise les valeurs négatives (suppressions) pour que la
  -- somme mensuelle corresponde à la croissance nette. L'affichage clampe à
  -- 0 côté interface pour ne pas montrer de jour « négatif ».
  delta := NEW.word_count - COALESCE(OLD.word_count, 0);
  IF delta <> 0 THEN
    INSERT INTO public.daily_activity (user_id, date, words_written)
    VALUES (NEW.user_id, now()::date, delta)
    ON CONFLICT (user_id, date) DO UPDATE
      SET words_written = public.daily_activity.words_written + EXCLUDED.words_written,
          updated_at = now();
  END IF;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Les quatre autres déclencheurs, remis sans filtre.
--
-- Une version antérieure de cette migration les avait restreints au roman
-- actif — l'inverse de ce qu'il fallait faire. Ces définitions les
-- rétablissent telles qu'elles étaient, que cette version ait été exécutée
-- ou non : les rejouer sur une base intacte ne change rien.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.fn_daily_wb()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.daily_activity (user_id, date, wb_activity, wb_count)
  VALUES (NEW.user_id, COALESCE(NEW.updated_at, now())::date, true, 1)
  ON CONFLICT (user_id, date) DO UPDATE
    SET wb_activity = true,
        wb_count = public.daily_activity.wb_count + 1,
        updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_daily_plan_postit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.daily_activity (user_id, date, plan_activity, plan_count)
  VALUES (NEW.user_id, COALESCE(NEW.updated_at, now())::date, true, 1)
  ON CONFLICT (user_id, date) DO UPDATE
    SET plan_activity = true,
        plan_count = public.daily_activity.plan_count + 1,
        updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_daily_plan_milestone()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.daily_activity (user_id, date, plan_activity, plan_count)
  VALUES (NEW.user_id, COALESCE(NEW.created_at, now())::date, true, 1)
  ON CONFLICT (user_id, date) DO UPDATE
    SET plan_activity = true,
        plan_count = public.daily_activity.plan_count + 1,
        updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_daily_plan_chapter()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Un changement du nombre de mots est de la rédaction, pas de la
  -- planification : il est déjà compté par fn_daily_writing_chapter.
  IF TG_OP = 'UPDATE' AND NEW.word_count IS DISTINCT FROM OLD.word_count THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.daily_activity (user_id, date, plan_activity, plan_count)
  VALUES (NEW.user_id, now()::date, true, 1)
  ON CONFLICT (user_id, date) DO UPDATE
    SET plan_activity = true,
        plan_count = public.daily_activity.plan_count + 1,
        updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_daily_plan_scene()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.word_count IS DISTINCT FROM OLD.word_count THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.daily_activity (user_id, date, plan_activity, plan_count)
  VALUES (NEW.user_id, now()::date, true, 1)
  ON CONFLICT (user_id, date) DO UPDATE
    SET plan_activity = true,
        plan_count = public.daily_activity.plan_count + 1,
        updated_at = now();
  RETURN NEW;
END;
$$;
