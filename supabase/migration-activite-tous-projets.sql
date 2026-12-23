-- Migration : le calendrier distingue les mots du roman actif des autres.
--
-- LE DÉFAUT
--
-- Cinq déclencheurs nourrissent le calendrier d'activité. Quatre comptent
-- le travail où qu'il soit fait — fiches d'univers, post-its, jalons,
-- chapitrage et scènes. Le cinquième, celui des mots écrits, était le seul
-- à exiger que le roman soit actif, et il ne se contentait pas d'ignorer
-- les autres : il les effaçait du tableau de bord.
--
-- Écrire plusieurs jours de suite sur un projet secondaire n'ajoutait donc
-- aucun mot au calendrier, alors que la moindre retouche de planification
-- sur ce même projet s'y inscrivait. Les journées s'allumaient en pastille
-- sans jamais compter comme des jours d'écriture, et le total du mois
-- ignorait une partie du travail réellement fait.
--
-- LA CORRECTION
--
-- Tout est compté, mais pas confondu. Une seconde colonne reçoit les mots
-- écrits hors du roman actif. Le calendrier peut alors les montrer — en
-- grisé, à côté des autres — et le compte des jours d'écriture retrouve
-- sa justesse, tandis que la projection du roman actif continue de ne
-- s'appuyer que sur ce qui le concerne.
--
-- AU PASSAGE : L'HEURE
--
-- Ces déclencheurs rangeaient chaque activité à la date UTC. Entre minuit
-- et une heure du matin à Paris, le serveur est encore la veille : les
-- mots écrits dans ce créneau se retrouvaient donc au mauvais jour, et le
-- tableau de bord affichait « aujourd'hui » sur la case précédente. Toutes
-- les dates sont désormais calculées à l'heure de Paris.
--
-- Ce que cette migration NE fait pas : retrouver le passé. Les mots écrits
-- ailleurs avant aujourd'hui n'ont jamais été enregistrés ; il n'existe
-- aucune trace d'où les reprendre. Seules les journées à venir sont
-- complètes.

-- ---------------------------------------------------------------------------
-- La colonne des mots écrits ailleurs.
-- ---------------------------------------------------------------------------
ALTER TABLE public.daily_activity
  ADD COLUMN IF NOT EXISTS words_other int4 NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.daily_activity.words_other IS
  'Mots écrits ce jour-là sur un roman AUTRE que le roman actif. '
  'Séparés de words_written pour que le calendrier puisse les montrer '
  'sans fausser la projection du roman actif.';

-- ---------------------------------------------------------------------------
-- Le compteur de mots : il range, il n'écarte plus.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_daily_writing_chapter()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  delta int4;
  v_actif bool;
BEGIN
  IF NEW.word_count IS NULL THEN RETURN NEW; END IF;

  -- Delta NET : on autorise les valeurs négatives (suppressions) pour que la
  -- somme mensuelle corresponde à la croissance nette. L'affichage clampe à
  -- 0 côté interface pour ne pas montrer de jour « négatif ».
  delta := NEW.word_count - COALESCE(OLD.word_count, 0);
  IF delta = 0 THEN RETURN NEW; END IF;

  SELECT COALESCE(n.is_active, false) INTO v_actif
  FROM public.novels n WHERE n.id = NEW.novel_id;

  IF COALESCE(v_actif, false) THEN
    INSERT INTO public.daily_activity (user_id, date, words_written)
    VALUES (NEW.user_id, (now() AT TIME ZONE 'Europe/Paris')::date, delta)
    ON CONFLICT (user_id, date) DO UPDATE
      SET words_written = public.daily_activity.words_written + EXCLUDED.words_written,
          updated_at = now();
  ELSE
    -- Écrit ailleurs : compté, mais dans sa propre colonne.
    INSERT INTO public.daily_activity (user_id, date, words_other)
    VALUES (NEW.user_id, (now() AT TIME ZONE 'Europe/Paris')::date, delta)
    ON CONFLICT (user_id, date) DO UPDATE
      SET words_other = public.daily_activity.words_other + EXCLUDED.words_other,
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
  VALUES (NEW.user_id, (COALESCE(NEW.updated_at, now()) AT TIME ZONE 'Europe/Paris')::date, true, 1)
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
  VALUES (NEW.user_id, (COALESCE(NEW.updated_at, now()) AT TIME ZONE 'Europe/Paris')::date, true, 1)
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
  VALUES (NEW.user_id, (COALESCE(NEW.created_at, now()) AT TIME ZONE 'Europe/Paris')::date, true, 1)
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
  VALUES (NEW.user_id, (now() AT TIME ZONE 'Europe/Paris')::date, true, 1)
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
  VALUES (NEW.user_id, (now() AT TIME ZONE 'Europe/Paris')::date, true, 1)
  ON CONFLICT (user_id, date) DO UPDATE
    SET plan_activity = true,
        plan_count = public.daily_activity.plan_count + 1,
        updated_at = now();
  RETURN NEW;
END;
$$;
