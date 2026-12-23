import { createClient } from "@/lib/supabase/server";
import { DashboardClient } from "./dashboard-client";
import { GoalCard } from "./goal-card";
import { personaPrefs } from "@/lib/persona";
import { FirstStepsBanner } from "./first-steps-banner";
import { WBNudge } from "@/components/home/WBNudge";
import { MilestoneAlerts, type MilestoneAlertItem } from "@/components/home/MilestoneAlerts";
import { utilisateurConnecte } from "@/lib/supabase/utilisateur";

// Fenêtre d'alerte « jalon approche » : J-7 par défaut. Au-delà, on considère
// que le jalon est encore lointain et on n'embête pas l'utilisatrice.
const MILESTONE_SOON_DAYS = 7;

const DEFAULT_DAILY_GOAL = 500;

export default async function DashboardPage() {
  const supabase = await createClient();
  // Vérification locale du jeton, sans aller-retour réseau — cf. utilisateurConnecte.
  const user = await utilisateurConnecte(supabase);

  if (!user) return null;

  const nowForQuery = new Date();
  const monthStartIso = new Date(nowForQuery.getFullYear(), nowForQuery.getMonth(), 1)
    .toISOString().slice(0, 10);
  const monthEndIso = new Date(nowForQuery.getFullYear(), nowForQuery.getMonth() + 1, 0)
    .toISOString().slice(0, 10);
  const todayIso = nowForQuery.toISOString().slice(0, 10);
  const soonIso = (() => {
    const d = new Date(nowForQuery);
    d.setDate(d.getDate() + MILESTONE_SOON_DAYS);
    return d.toISOString().slice(0, 10);
  })();
  /* Jusqu'où remonter dans les jalons en retard.

     La requête n'avait pas de borne basse : elle rapportait TOUS les
     jalons non terminés dont la date est passée, sans limite d'ancienneté.
     Sur une planification nourrie — plusieurs centaines d'éléments — cela
     ramenait un historique entier à chaque ouverture de l'accueil, pour
     n'en afficher que les premiers. Et un jalon oublié depuis deux ans
     n'est plus une alerte : c'est de l'archéologie. */
  const retardMaxIso = (() => {
    const d = new Date(nowForQuery);
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  })();
  const weekStartIso = (() => {
    const d = new Date(nowForQuery);
    const offset = (d.getDay() + 6) % 7; // lundi = 0
    d.setDate(d.getDate() - offset);
    return d.toISOString().slice(0, 10);
  })();
  const todayForWeekIso = todayIso;
  /* Sept derniers jours GLISSANTS — pas la semaine civile.
     Le rythme d'écriture ne redémarre pas le lundi matin. */
  const rolling7StartIso = (() => {
    const d = new Date(nowForQuery);
    d.setDate(d.getDate() - 6);
    return d.toISOString().slice(0, 10);
  })();

  // === Toutes les requêtes en parallèle ===
  // Avant : 7 awaits séquentiels (somme des latences, ~1-2 s sur Supabase).
  // Maintenant : Promise.all → max des latences (~150-300 ms).
  // On a aussi resserré les SELECT (plus de novels(*) ni chapters(...)),
  // et on fetch séparément le dernier chapitre modifié au lieu de tirer
  // tous les chapitres de tous les romans.
  /* Les trois fenêtres d'activité tiennent dans une seule requête.

     Le mois civil, la semaine en cours et les sept derniers jours
     glissants se recouvrent presque entièrement — on demandait pourtant
     trois fois la même table, pour des plages qui se chevauchent. Une
     requête sur la plage la plus large les couvre toutes ; les trois
     découpages se font ensuite en mémoire, sans réseau. */
  /* Une seconde fenêtre, plus large, pour les semaines sans écriture. */
  const rolling30StartIso = (() => {
    const d = new Date(nowForQuery);
    d.setDate(d.getDate() - 29);
    return d.toISOString().slice(0, 10);
  })();
  const activiteDebutIso = [
    monthStartIso,
    weekStartIso,
    rolling7StartIso,
    rolling30StartIso,
  ].sort()[0];
  const activiteFinIso = [monthEndIso, todayIso].sort().slice(-1)[0];

  const [
    projectsRes,
    activityRes,
    lastWbRes,
    milestoneRes,
    alertMilestoneRes,
    wbCountRes,
    lastChapterRes,
    profileRes,
  ] = await Promise.all([
    supabase
      .from("projects")
      .select(
        // Colonnes nécessaires uniquement. Plus de novels(*) qui pulle
        // notes/cover/etc inutiles ni chapters(...) qui pouvait être lourd.
        `id, title, genre, created_at, updated_at, cover_image_url,
         novels (
           id, title, current_words, word_goal, is_active, status,
           activated_at, activation_word_count, project_id, created_at, updated_at,
           words_per_session, sessions_per_week
         )`,
      )
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      // Ordre STABLE des romans dans chaque projet : par date de création
      // croissante. Sans ça, Supabase renvoie les romans dans un ordre
      // non garanti — qui changeait visuellement dès qu'on modifiait le
      // statut d'un roman (updated_at modifié → réordonnancement implicite).
      .order("created_at", { referencedTable: "novels", ascending: true }),
    supabase
      .from("daily_activity")
      .select("date, words_written, words_other, wb_activity, wb_count, plan_activity, plan_count")
      .eq("user_id", user.id)
      .gte("date", activiteDebutIso)
      .lte("date", activiteFinIso),
    supabase
      .from("daily_activity")
      .select("date")
      .eq("user_id", user.id)
      .eq("wb_activity", true)
      .order("date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("planning_milestones")
      .select("id, title, type, status, color, target_date")
      .eq("user_id", user.id)
      .not("target_date", "is", null)
      .gte("target_date", monthStartIso)
      .lte("target_date", monthEndIso),
    supabase
      .from("planning_milestones")
      .select("id, title, type, status, color, target_date, novel_id, novels(title)")
      .eq("user_id", user.id)
      .not("target_date", "is", null)
      .neq("status", "done")
      .gte("target_date", retardMaxIso)
      .lte("target_date", soonIso)
      .order("target_date", { ascending: true }),
    supabase
      .from("wb_entries")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    // Dernier chapitre modifié pour le hero « Reprenez votre histoire »
    // — un seul résultat, indépendant du nombre total de chapitres
    // (avant on tirait TOUS les chapitres pour n'en utiliser qu'un).
    supabase
      .from("chapters")
      .select("id, title, updated_at, novel_id")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    // Persona → préférences d'interface (nudges, conseils, bandeau).
    supabase
      .from("profiles")
      .select("persona")
      .eq("id", user.id)
      .single(),
  ]);

  const prefs = personaPrefs(
    (profileRes.data as { persona: string | null } | null)?.persona,
  );

  const projects = projectsRes.data;
  /* Les trois fenêtres, découpées dans le même jeu de lignes. */
  const activiteToutes = activityRes.data ?? [];
  const dansPlage = (d: string, debut: string, fin: string) => d >= debut && d <= fin;
  const activityRows = activiteToutes.filter((r) =>
    dansPlage(r.date, monthStartIso, monthEndIso),
  );
  const weekActivityRows = activiteToutes.filter((r) =>
    dansPlage(r.date, weekStartIso, todayForWeekIso),
  );
  const rolling7Rows = activiteToutes.filter((r) =>
    dansPlage(r.date, rolling7StartIso, todayIso),
  );
  const rolling30Rows = activiteToutes.filter((r) =>
    dansPlage(r.date, rolling30StartIso, todayIso),
  );
  const lastWbRow = lastWbRes.data;
  const milestoneRows = milestoneRes.data;
  const alertMilestoneRows = alertMilestoneRes.data;
  const wbCount = wbCountRes.count;
  const lastChapterAcrossAll = lastChapterRes.data;

  // Mots écrits totaux (tous romans, tous projets)
  const totalWords = projects?.reduce((sum, p) =>
    sum + ((p as { novels?: { current_words: number }[] }).novels
      ?.reduce((s, n) => s + n.current_words, 0) ?? 0), 0) ?? 0;

  // Mots de la semaine
  const weekWordsTotal = weekActivityRows.reduce(
    (s, r) => s + Math.max(0, r.words_written ?? 0),
    0,
  );

  type AlertRow = {
    id: string;
    title: string;
    type: string | null;
    status: string | null;
    color: string | null;
    target_date: string | null;
    novel_id: string | null;
    novels: { title: string } | { title: string }[] | null;
  };
  const milestoneAlerts: MilestoneAlertItem[] = (alertMilestoneRows as AlertRow[] | null ?? [])
    .filter((m) => !!m.target_date)
    .map((m) => {
      const novelTitle = Array.isArray(m.novels)
        ? m.novels[0]?.title ?? null
        : m.novels?.title ?? null;
      const target = m.target_date as string;
      const diffMs = new Date(target + "T00:00:00").getTime() - new Date(todayIso + "T00:00:00").getTime();
      const daysDelta = Math.round(diffMs / 86_400_000);
      return {
        id: m.id,
        title: m.title,
        type: m.type ?? "custom",
        status: m.status ?? "planned",
        color: m.color,
        targetDate: target,
        daysDelta, // < 0 = en retard, 0 = aujourd'hui, > 0 = à venir
        novelId: m.novel_id,
        novelTitle,
      };
    });

  type MilestoneLite = {
    id: string;
    title: string;
    type: string;
    status: string;
    color: string | null;
  };
  const milestonesByDate = new Map<string, MilestoneLite[]>();
  for (const m of milestoneRows ?? []) {
    if (!m.target_date) continue;
    const list = milestonesByDate.get(m.target_date) ?? [];
    list.push({
      id: m.id,
      title: m.title,
      type: m.type ?? "custom",
      status: m.status ?? "planned",
      color: m.color ?? null,
    });
    milestonesByDate.set(m.target_date, list);
  }

  const activityByDate = new Map<string, {
    words_written: number;
    words_other: number;
    wb_count: number;
    plan_count: number;
    wb_activity: boolean;
    plan_activity: boolean;
  }>();
  for (const r of activityRows) {
    activityByDate.set(r.date, {
      words_written: r.words_written ?? 0,
      words_other: r.words_other ?? 0,
      wb_count: r.wb_count ?? 0,
      plan_count: r.plan_count ?? 0,
      wb_activity: !!r.wb_activity,
      plan_activity: !!r.plan_activity,
    });
  }

  const allNovels = projects?.flatMap(p => p.novels ?? []) ?? [];
  const activeNovel = allNovels.find((n: { is_active?: boolean }) => n.is_active);

  /* Le rythme réglé dans les paramètres du roman.
     Ces deux colonnes n'étaient pas demandées à la requête ci-dessus : elles
     arrivaient donc toujours indéfinies, et le tableau de bord retombait en
     silence sur la valeur par défaut. Un roman réglé à 1 500 mots par jour
     était jugé sur 500, sans que rien ne le signale. */
  const DAILY_GOAL = (() => {
    if (!activeNovel) return DEFAULT_DAILY_GOAL;
    const wps = (activeNovel as { words_per_session?: number | null }).words_per_session ?? 0;
    const spw = (activeNovel as { sessions_per_week?: number | null }).sessions_per_week ?? 0;
    if (wps > 0 && spw > 0) return Math.max(50, Math.round((wps * spw) / 7));
    return DEFAULT_DAILY_GOAL;
  })();

  // Monthly activity
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayNum = now.getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const startOffset = (firstDayOfWeek + 6) % 7;

  function isoDate(y: number, m: number, d: number): string {
    const mm = String(m + 1).padStart(2, "0");
    const dd = String(d).padStart(2, "0");
    return `${y}-${mm}-${dd}`;
  }

  const monthActivity = Array.from({ length: daysInMonth }, (_, i) => {
    const dayNum = i + 1;
    const iso = isoDate(year, month, dayNum);
    const row = activityByDate.get(iso);
    const words = row?.words_written ?? 0;
    /* Les mots écrits ailleurs ce jour-là — sur un autre roman que
       l'actif. Comptés à part pour pouvoir être montrés sans fausser la
       projection du roman actif. */
    const wordsOther = Math.max(0, row?.words_other ?? 0);
    // Pour l'affichage (intensité, tooltip, streak) on clampe à 0 :
    // un jour à delta négatif (grosse suppression) ne doit pas s'afficher en « rouge »
    // ni apparaître avec une opacité négative. La somme mensuelle, elle, reste nette.
    const wordsDisplay = Math.max(0, words);
    const wbCount = row?.wb_count ?? 0;
    const planCount = row?.plan_count ?? 0;
    const redactionIntensity = Math.min(1, wordsDisplay / Math.max(DAILY_GOAL, 1));
    const wbIntensity = Math.min(1, wbCount / 3);
    const planIntensity = Math.min(1, planCount / 3);
    return {
      day: dayNum,
      words,
      wordsDisplay,
      wordsOther,
      wbCount,
      planCount,
      ratio: redactionIntensity,
      wbIntensity,
      planIntensity,
      isFuture: dayNum > todayNum,
      isToday: dayNum === todayNum,
      milestones: milestonesByDate.get(iso) ?? [],
    };
  });

  const lastWbDate = lastWbRow?.date ? new Date(lastWbRow.date).getTime() : 0;
  const nowMs = now.getTime();
  const daysSinceWB =
    lastWbDate > 0 ? Math.floor((nowMs - lastWbDate) / 86_400_000) : Infinity;
  const recentRedaction = monthActivity
    .slice(Math.max(0, todayNum - 7), todayNum)
    .some((d) => d.wordsDisplay > 0);
  const showWBNudge = recentRedaction && daysSinceWB > 7;

  let streak = 0;
  for (let d = todayNum; d >= 1; d--) {
    if (monthActivity[d - 1].wordsDisplay > 0) streak++;
    else break;
  }

  const activeGoal = (activeNovel as { word_goal?: number | null } | undefined)?.word_goal ?? 0;
  const activeWords = (activeNovel as { current_words?: number } | undefined)?.current_words ?? 0;
  const remainingWords = Math.max(0, activeGoal - activeWords);
  const activeNovelGoalReached = activeGoal > 0 && activeWords >= activeGoal;
  const activeNovelTitle =
    (activeNovel as { title?: string } | undefined)?.title ?? null;

  /* ===== Avancement et rythme, sans date de départ =====

     Avant : tout se mesurait sur la fenêtre [activation, aujourd'hui]. Cette
     date d'activation est posée automatiquement au moment où l'on rend un
     roman actif, et rien ne permet de la corriger. Un roman activé des
     semaines avant la première séance d'écriture traînait donc un déficit
     qu'il ne pouvait plus rattraper : des milliers de mots « attendus » pour
     des jours où personne n'avait jamais prévu d'écrire. Le tableau de bord
     annonçait « en retard » et n'avait aucun moyen d'annoncer autre chose.

     Il n'y a plus de début. L'avancement se lit sur le roman entier — les
     mots écrits sur l'objectif total — et le rythme sur les sept derniers
     jours glissants, une fenêtre qui avance avec le temps et qu'aucune date
     passée ne leste. Arrêter une semaine se voit, et se rattrape. */
const sommeMots = (lignes: { words_written: number | null }[]) =>
    lignes.reduce((somme, r) => somme + Math.max(0, r.words_written ?? 0), 0);

  /* Le rythme, sur sept jours — ou sur trente quand sept ne disent rien.

     La fenêtre glissante de sept jours a un défaut qu'on ne voit qu'après
     une pause : passé une semaine sans écrire, elle ne contient plus rien,
     et la carte se vide. Rythme, fin estimée et statut affichaient tous
     « — » à quelqu'un qui a pourtant vingt-cinq mille mots derrière elle.
     Le silence d'une semaine devenait une absence de données.

     On élargit alors à trente jours plutôt que de ne rien dire. La carte
     annonce la fenêtre qu'elle a retenue, pour qu'on sache sur quoi le
     chiffre porte. Si trente jours sont vides eux aussi, c'est qu'il n'y
     a réellement rien à mesurer. */
  const rolling7Words = sommeMots(rolling7Rows);
  const rolling30Words = sommeMots(rolling30Rows);
  const fenetreJours = rolling7Words > 0 ? 7 : 30;
  const realDailyPace =
    (rolling7Words > 0 ? rolling7Words : rolling30Words) / fenetreJours;
  const progressPct = activeGoal > 0
    ? Math.round((activeWords / activeGoal) * 100)
    : 0;
  const etaDays =
    realDailyPace > 0 && remainingWords > 0
      ? Math.ceil(remainingWords / realDailyPace)
      : 0;
  const etaDate = etaDays > 0 ? new Date(nowMs + etaDays * 86_400_000) : null;
  const paceDelta = realDailyPace - DAILY_GOAL;
  const paceVerdict =
    activeGoal === 0 || activeNovelGoalReached
      ? null
      : realDailyPace <= 0
        ? "noData"
        : paceDelta >= 0
          ? "ahead"
          : paceDelta > -DAILY_GOAL * 0.3
            ? "onTrack"
            : "behind";

  // Roman correspondant au dernier chapitre modifié (pour le hero
  // « Reprenez votre histoire »). On le résout depuis la liste des romans
  // déjà chargés — pas de requête supplémentaire.
  const lastChapter = lastChapterAcrossAll
    ? {
        title: lastChapterAcrossAll.title,
        updated_at: lastChapterAcrossAll.updated_at,
        novel_id: lastChapterAcrossAll.novel_id,
      }
    : null;
  const lastNovel = lastChapter
    ? allNovels.find((n: { id: string }) => n.id === lastChapter.novel_id) ?? null
    : null;
  const lastProject = lastNovel
    ? projects?.find(p => p.id === (lastNovel as { project_id: string }).project_id)
    : null;

  // Mots de la semaine — calculé plus haut via une requête dédiée qui
  // traverse correctement la frontière entre mois.
  const weekWords = weekWordsTotal;

  // Répartition des romans par étape. Les valeurs viennent de
  // NovelStatus : a_ecrire, premier_jet, revision, reecriture, correction,
  // termine, publie. Le filtre précédent cherchait « en_cours »,
  // « redaction » et « relecture », qui n'existent nulle part — la carte
  // ne comptait donc presque rien.
  const REDACTION_STATUSES = ["a_ecrire", "premier_jet"];
  const REECRITURE_STATUSES = ["revision", "reecriture", "correction"];
  const FINI_STATUSES = ["termine", "publie"];

  const novelsRedac = allNovels.filter(
    (n: { status?: string }) => !n.status || REDACTION_STATUSES.includes(n.status),
  ).length;
  const novelsReecr = allNovels.filter((n: { status?: string }) =>
    REECRITURE_STATUSES.includes(n.status ?? ""),
  ).length;

  // Un projet est terminé quand tous ses romans le sont — un projet sans
  // roman ne l'est pas : il n'a rien à finir.
  const projetsTermines = (projects ?? []).filter((p) => {
    const ns = (p as { novels?: { status?: string }[] }).novels ?? [];
    return ns.length > 0 && ns.every((n) => FINI_STATUSES.includes(n.status ?? ""));
  }).length;

  // Jours d'écriture du mois (au moins un mot écrit).
  /* Un jour d'écriture est un jour où l'on a écrit — peu importe sur quel
     roman. Ce compte ne retenait que le roman actif : une semaine passée
     sur un projet secondaire n'y apparaissait pas du tout. */
  const writingDaysCount = monthActivity.filter(
    (d) => d.wordsDisplay > 0 || d.wordsOther > 0,
  ).length;

  const fmtDay = (d: Date) =>
    d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
  const etaLabel = etaDate ? fmtDay(etaDate) : null;

  /* La date que PROMET le réglage du roman.
     La page des paramètres l'affiche déjà — « fin estimée du premier jet
     le 9 décembre 2026 » — en divisant ce qui reste par le rythme déclaré.
     Le tableau de bord, lui, ne montrait que la projection du rythme réel,
     sans jamais nommer le plan dont elle s'écarte : deux pages annonçaient
     deux dates sans qu'aucune ne dise à quoi l'autre répondait. Les deux
     figurent maintenant côte à côte, et l'écart entre elles est l'information
     utile. */
  const plannedEtaDays =
    DAILY_GOAL > 0 && remainingWords > 0
      ? Math.ceil(remainingWords / DAILY_GOAL)
      : 0;
  const plannedEtaLabel =
    plannedEtaDays > 0 ? fmtDay(new Date(nowMs + plannedEtaDays * 86_400_000)) : null;

  // Hero alternatif pour le persona « Explorateur » : tant qu'aucune
  // fiche d'univers n'existe, on invite à esquisser le worldbuilding
  // plutôt qu'à reprendre l'écriture.
  const wbHeroProjectId = lastProject?.id ?? projects?.[0]?.id ?? null;
  const showWbHero =
    prefs.helpLevel === "high" && (wbCount ?? 0) === 0 && !!wbHeroProjectId;

  return (
    <div className="rd-page">
      {/* Nudges — masqués pour le persona « Autonome » (prefs.showNudges). */}
      {prefs.showNudges && showWBNudge && <WBNudge daysSinceWB={daysSinceWB} />}
      {prefs.showNudges && milestoneAlerts.length > 0 && (
        <MilestoneAlerts items={milestoneAlerts} />
      )}

      {/* Bandeau « Premiers pas » — persona Explorateur uniquement. */}
      {prefs.helpLevel === "high" && <FirstStepsBanner hasProjects={!!projects && projects.length > 0} />}

      {/* === Hero === */}
      {showWbHero ? (
        <div className="rd-hero rd-fade-in">
          <div className="rd-hero-mark">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="var(--accent)" strokeWidth="1.4" />
              <path
                d="M3 12H21M12 3C14.5 6 14.5 18 12 21M12 3C9.5 6 9.5 18 12 21"
                stroke="var(--accent)"
                strokeWidth="1.4"
              />
            </svg>
          </div>
          <div className="rd-hero-body">
            <div className="rd-hero-title">
              Esquissez votre univers <em>donnez chair à votre monde.</em>
            </div>
            <div className="rd-hero-sub">
              Personnages, lieux, magie, factions — posez les fondations de
              votre histoire avant de la raconter.
            </div>
          </div>
          <a href={`/wb/${wbHeroProjectId}`} className="rd-btn rd-btn-primary">
            Ouvrir le World Building
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
              <path d="M3 7H11M11 7L7.5 3.5M11 7L7.5 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>
      ) : (
        <div className="rd-hero rd-fade-in">
          <div className="rd-hero-mark">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 20L14 10M14 10L18 6C19 5 20.5 5 21.5 6C22.5 7 22.5 8.5 21.5 9.5L17.5 13.5M14 10L17.5 13.5M17.5 13.5L10 21H4V15"
                stroke="var(--accent)"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="rd-hero-body">
            <div className="rd-hero-title">
              Reprenez votre histoire <em>là où votre plume s&apos;est posée.</em>
            </div>
            {lastChapter && lastNovel ? (
              <div className="rd-hero-sub">
                {lastChapter.title} ·{" "}
                <span className="serif italic" style={{ color: "var(--text-2)" }}>
                  {lastNovel.title}
                </span>{" "}
                · modifié {relativeTime(lastChapter.updated_at)}
              </div>
            ) : (
              <div className="rd-hero-sub">
                {projects && projects.length > 0
                  ? "Continuez votre histoire là où vous l'avez laissée."
                  : "Créez votre premier projet pour commencer à écrire."}
              </div>
            )}
          </div>
          {lastNovel && (
            <a href={`/editor/${lastNovel.id}`} className="rd-btn rd-btn-primary">
              Reprendre l&apos;écriture
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <path d="M3 7H11M11 7L7.5 3.5M11 7L7.5 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          )}
        </div>
      )}

      {/* === Statistiques === */}
      <div className="rd-stat-grid">
        {/* Le chiffre est un CUMUL depuis toujours ; la légende, la semaine
            écoulée. Sans « au total » collé à la valeur, les deux lignes se
            lisaient d'un trait — « 120 409 — cette semaine » — et le total
            passait pour la production de la semaine. */}
        <StatCard
          label="Mots écrits"
          value={totalWords.toLocaleString("fr-FR")}
          suffix="au total"
          caption={
            weekWords > 0 ? (
              <>
                <span className="up">▲ + {weekWords.toLocaleString("fr-FR")}</span> cette semaine
              </>
            ) : (
              "aucun mot cette semaine"
            )
          }
        />
        <StatCard
          label="Romans"
          value={String(allNovels.length)}
          caption={`${novelsRedac} rédaction · ${novelsReecr} réécriture`}
        />
        {/* Pas « Projets actifs » : un projet n'a pas d'état d'activité
            dans Autris — seuls les romans en ont un (novels.is_active).
            « Terminé », en revanche, se déduit : tous les romans du projet
            au statut termine ou publie. */}
        <StatCard
          label="Projets"
          value={String(projects?.length ?? 0)}
          caption={
            projetsTermines > 0
              ? `${projetsTermines} terminé${projetsTermines > 1 ? "s" : ""} · + ${wbCount ?? 0} fiches univers`
              : `+ ${wbCount ?? 0} fiches univers`
          }
        />
        <StatCard
          label="Jours d'écriture"
          value={String(writingDaysCount)}
          suffix="ce mois"
          caption={
            streak > 0
              ? `◆ ${streak} jour${streak > 1 ? "s" : ""} d'affilée`
              : "◆ pas de série en cours"
          }
        />
      </div>

      {/* === Objectif du mois / Vos univers === */}
      <div className="rd-dash-grid">
        <GoalCard
          monthActivity={monthActivity}
          startOffset={startOffset}
          monthIndex={month}
          todayNum={todayNum}
          activeNovelTitle={activeNovelTitle}
          activeNovelExists={!!activeNovel}
          activeNovelGoalReached={activeNovelGoalReached}
          dailyGoal={DAILY_GOAL}
          streak={streak}
          totalWordsNovel={activeWords}
          goalWordsNovel={activeGoal}
          progressPct={progressPct}
          etaLabel={etaLabel}
          plannedEtaLabel={plannedEtaLabel}
          realDailyPace={realDailyPace}
          fenetreJours={fenetreJours}
          paceVerdict={paceVerdict}
        />
        <div>
          <DashboardClient projects={projects ?? []} lastProjectTitle={lastProject?.title} />
        </div>
      </div>
    </div>
  );
}

/* ========== Sub-components ========== */

function StatCard({
  label,
  value,
  suffix,
  caption,
}: {
  label: string;
  value: string;
  suffix?: string;
  caption: React.ReactNode;
}) {
  return (
    <div className="rd-stat-card rd-fade-in">
      <div className="rd-glint" />
      <div className="rd-stat-label">{label}</div>
      <div className="rd-stat-value">
        {value}
        {suffix && <span className="suffix">{suffix}</span>}
      </div>
      <div className="rd-stat-caption">{caption}</div>
    </div>
  );
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} heure${hours > 1 ? "s" : ""}`;
  const days = Math.floor(hours / 24);
  return `il y a ${days} jour${days > 1 ? "s" : ""}`;
}
