-- Migration : l'activité du calendrier ne compte que le roman actif.
--
-- LE DÉFAUT
--
-- Cinq déclencheurs nourrissent le calendrier d'activité. Un seul vérifiait
-- que le travail portait sur le roman actif : celui des mots écrits. Les
-- quatre autres — fiches d'univers, post-its, jalons, chapitres et scènes —
-- comptaient le travail de TOUS les projets, sans distinction.
--
-- Conséquence, vue sur un vrai tableau de bord : une autrice écrit des
-- bonus sur un projet secondaire pendant deux semaines. Les mots ne sont
-- pas comptés, puisque le roman n'est pas actif — c'est voulu. Mais chaque
-- journée s'allume quand même en pastille « planification », et le compte
-- des jours actifs grimpe. Le calendrier affiche alors douze jours
-- d'activité pour cinq jours d'écriture, et la carte du roman actif se
-- remplit de travail qui ne la concerne pas.
--
-- Deux portées différentes dans la même carte : c'est ça, l'erreur.
--
-- LA CORRECTION
--
-- Les cinq déclencheurs appliquent désormais la même règle que celui des
-- mots. Pour la planification, le critère est le roman actif. Pour les
-- fiches d'univers, qui appartiennent à un projet et non à un roman, c'est
-- le projet qui contient le roman actif — l'équivalent le plus proche.
--
-- Ce que cette migration NE fait pas : effacer l'historique. Les journées
-- déjà enregistrées gardent leurs chiffres. Seules les activités à venir
-- suivent la nouvelle règle.

-- ---------------------------------------------------------------------------
-- Fiches d'univers : le projet du roman actif.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_daily_wb()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actif bool;
BEGIN
  -- Une fiche appartient à un projet ; le roman actif aussi. On compte la
  -- fiche si son projet est celui où se trouve le roman actif.
  SELECT EXISTS (
    SELECT 1 FROM public.novels n
    WHERE n.project_id = NEW.project_id AND n.is_active
  ) INTO v_actif;
  IF NOT v_actif THEN RETURN NEW; END IF;

  INSERT INTO public.daily_activity (user_id, date, wb_activity, wb_count)
  VALUES (NEW.user_id, COALESCE(NEW.updated_at, now())::date, true, 1)
  ON CONFLICT (user_id, date) DO UPDATE
    SET wb_activity = true,
        wb_count = public.daily_activity.wb_count + 1,
        updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Post-its de planification : le roman actif.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_daily_plan_postit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actif bool;
BEGIN
  SELECT COALESCE(n.is_active, false) INTO v_actif
  FROM public.novels n WHERE n.id = NEW.novel_id;
  IF NOT v_actif THEN RETURN NEW; END IF;

  INSERT INTO public.daily_activity (user_id, date, plan_activity, plan_count)
  VALUES (NEW.user_id, COALESCE(NEW.updated_at, now())::date, true, 1)
  ON CONFLICT (user_id, date) DO UPDATE
    SET plan_activity = true,
        plan_count = public.daily_activity.plan_count + 1,
        updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Jalons : le roman actif.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_daily_plan_milestone()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actif bool;
BEGIN
  SELECT COALESCE(n.is_active, false) INTO v_actif
  FROM public.novels n WHERE n.id = NEW.novel_id;
  IF NOT v_actif THEN RETURN NEW; END IF;

  INSERT INTO public.daily_activity (user_id, date, plan_activity, plan_count)
  VALUES (NEW.user_id, COALESCE(NEW.created_at, now())::date, true, 1)
  ON CONFLICT (user_id, date) DO UPDATE
    SET plan_activity = true,
        plan_count = public.daily_activity.plan_count + 1,
        updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Chapitrage : le roman actif.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_daily_plan_chapter()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actif bool;
BEGIN
  -- Un changement du nombre de mots est de la rédaction, pas de la
  -- planification : il est déjà compté ailleurs.
  IF TG_OP = 'UPDATE' AND NEW.word_count IS DISTINCT FROM OLD.word_count THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(n.is_active, false) INTO v_actif
  FROM public.novels n WHERE n.id = NEW.novel_id;
  IF NOT v_actif THEN RETURN NEW; END IF;

  INSERT INTO public.daily_activity (user_id, date, plan_activity, plan_count)
  VALUES (NEW.user_id, now()::date, true, 1)
  ON CONFLICT (user_id, date) DO UPDATE
    SET plan_activity = true,
        plan_count = public.daily_activity.plan_count + 1,
        updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Scènes : le roman actif, atteint par le chapitre qui les porte.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_daily_plan_scene()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actif bool;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.word_count IS DISTINCT FROM OLD.word_count THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(n.is_active, false) INTO v_actif
  FROM public.chapters c
  JOIN public.novels n ON n.id = c.novel_id
  WHERE c.id = NEW.chapter_id;
  IF NOT COALESCE(v_actif, false) THEN RETURN NEW; END IF;

  INSERT INTO public.daily_activity (user_id, date, plan_activity, plan_count)
  VALUES (NEW.user_id, now()::date, true, 1)
  ON CONFLICT (user_id, date) DO UPDATE
    SET plan_activity = true,
        plan_count = public.daily_activity.plan_count + 1,
        updated_at = now();
  RETURN NEW;
END;
$$;
