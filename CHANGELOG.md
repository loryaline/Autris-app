# Changelog

Toutes les modifications notables d'Autris sont consignées ici.

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/),
versionné selon [SemVer](https://semver.org/lang/fr/).

> **Workflow** : les changements en cours s'accumulent dans la section
> `[À venir]`. Au moment d'une release, on bouge le bloc dans une nouvelle
> version datée, et on merge `dev` → `main`.

---

## [À venir]

### Ajouts


### Changements


### Corrections


### Retraits


---

## [0.17.0] — 2026-12-24

### Corrections

- **Le tableau de bord n'est plus à l'heure du serveur, mais à la tienne.** Toutes les dates se calculaient en temps universel. Entre minuit et une heure du matin à Paris, le serveur est encore la veille : le calendrier entourait donc la mauvaise case, « aujourd'hui » désignait hier, et les mots écrits dans ce créneau étaient rangés au jour précédent. Vérifié : à 23 h 30 en temps universel, la date du serveur est le 23 décembre quand celle de Paris est déjà le 24.

  Le mois affiché, le nombre de jours, la case du jour, le premier lundi, les fenêtres glissantes et les bornes des jalons suivent désormais le fuseau de l'autrice. Côté base, les cinq déclencheurs d'activité rangent eux aussi à l'heure de Paris. Ce fuseau tient en une constante, à faire évoluer le jour où il devra suivre chaque compte.

### Ajouts

- **Un rattrapage pour les mots écrits ailleurs avant la correction.** Ils n'étaient enregistrés nulle part, mais l'éditeur garde des instantanés de chaque chapitre, horodatés et comptés. En parcourant ces versions, la différence entre deux instantanés successifs redonne les mots écrits entre eux. Le script `supabase/backfill-mots-ecrits-ailleurs.sql` reconstruit ainsi les journées passées — uniquement pour les romans non actifs, pour ne rien compter deux fois, et sans danger à relancer. Il ne peut retrouver que ce dont un instantané existe.

---

## [0.16.1] — 2026-12-24

### Changements

- **Le projet où l'on écrit passe en tête de « Vos univers ».** La liste suivait l'ordre de la base, c'est-à-dire la dernière modification tous projets confondus : le projet qui porte le roman actif pouvait se retrouver en quatrième position, sous trois autres auxquels on ne touche pas, alors que c'est le seul dont parle toute la colonne de gauche. Les autres gardent leur ordre entre eux.

---

## [0.16.0] — 2026-12-24

### Ajouts

- **Le calendrier montre les mots écrits ailleurs, en grisé.** Une journée peut désormais porter deux chiffres : ce qui a été écrit sur le roman actif, en pleine encre, et ce qui l'a été sur un autre roman, juste en dessous et en retrait. Quand il n'y a que du « ailleurs », ce chiffre prend la place centrale plutôt que de laisser la case vide comme si la journée n'avait rien vu passer. Le résumé du mois ajoute de même un total « … ailleurs » à côté du total principal.

### Corrections

- **Le compte des jours d'écriture était faux.** Cinq déclencheurs nourrissent le calendrier. Quatre comptaient le travail où qu'il soit fait — fiches d'univers, post-its, jalons, chapitrage et scènes. Le cinquième, celui des **mots**, était le seul à exiger que le roman soit actif, et il ne se contentait pas d'ignorer les autres : il les effaçait. Écrire plusieurs jours de suite sur un projet secondaire n'ajoutait donc aucun mot, alors que la moindre retouche de planification sur ce même projet s'inscrivait au calendrier. Les journées s'allumaient en pastille sans jamais compter comme des jours d'écriture.

  Tout est compté maintenant, mais rangé séparément, et « jours d'écriture » retient toute journée où l'on a écrit, ici ou ailleurs. Cette correction vit dans la base : **il faut exécuter `supabase/migration-activite-tous-projets.sql`**. Elle ne retrouve pas le passé — les mots écrits ailleurs avant aujourd'hui n'ont jamais été enregistrés, il n'existe aucune trace d'où les reprendre.

- **La carte du roman actif ne se vide plus après une pause.** Le rythme se mesurait sur sept jours glissants : passé une semaine sans écrire, la fenêtre était vide et tout s'effaçait — rythme, fin estimée et statut affichaient « — » à quelqu'un qui a pourtant vingt-cinq mille mots derrière elle. Le silence d'une semaine devenait une absence de données. La fenêtre s'élargit à trente jours quand sept ne disent rien, et la carte annonce laquelle elle a retenue : « Rythme (7 j) » ou « Rythme (30 j) ».

---

## [0.15.1] — 2026-10-21

### Changements

- **La planification et le plateau d'univers ne font plus attendre plusieurs fois.** Ces deux pages procédaient par vagues successives : la planification lançait sept requêtes, attendait, puis en lançait deux autres qui réclamaient les identifiants obtenus à la première ; le plateau en enchaînait quatre, chacune après la fin de la précédente. Or c'est le **trajet** jusqu'à la base qui coûte, pas la requête : quatre vagues coûtaient quatre fois ce qu'une seule coûte.

  Ces retardataires n'avaient en réalité pas besoin d'attendre. Les valeurs de cellules et les scènes se rattachent à un chapitre, et un chapitre connaît son roman ; un lien part d'une fiche, et une fiche connaît son projet. On les demande donc par le roman ou par le projet, en joignant la table intermédiaire. La planification passe de deux vagues à une, le plateau de quatre à une.

- **L'éditeur garde ses deux vagues**, et c'est délibéré : ses fiches d'univers dépendent du projet du roman, qu'il faut d'abord résoudre. Le détour par une double jointure serait fragile pour un gain nul sur la page déjà la plus rapide.

---

## [0.15.0] — 2026-10-20

### Changements

- **L'accueil interroge la base huit fois au lieu de dix, et ne balaie plus d'historique.** Trois des requêtes lisaient la même table d'activité sur des plages qui se recouvrent presque entièrement — le mois civil, la semaine en cours, les sept derniers jours glissants. Une seule requête couvre désormais la plage la plus large, et les trois découpages se font en mémoire.
- **Les jalons en retard s'arrêtent à trente jours.** La requête n'avait aucune borne basse : elle rapportait tous les jalons non terminés dont la date est passée, sans limite d'ancienneté, pour n'en afficher que les premiers. Sur une planification de plusieurs centaines d'éléments, c'était un historique entier ramené à chaque ouverture. Et un jalon oublié depuis deux ans n'est plus une alerte.

  Ce second point change ce qui s'affiche, pas seulement ce qui se charge : un retard de plus d'un mois ne remonte plus en alerte. La fenêtre se règle d'une ligne si elle est trop courte.

---

## [0.14.1] — 2026-10-20

### Corrections

- **L'écran des idées a enfin une mise en page de bureau.** Il n'en avait qu'une, celle du téléphone : une colonne de 720 px et un bouton flottant collé au coin bas-droit de la fenêtre — pas de la liste. Sur un grand écran il se retrouvait à sept cents pixels des idées auxquelles il se rapporte, et réservait sous lui la hauteur d'une barre de navigation qui n'existe pas là. « Nouvelle idée » rejoint le titre au bureau ; le bouton flottant reste sur téléphone, où il est à sa place, sous le pouce.

---

## [0.14.0] — 2026-10-20

### Corrections

- **Le texte le plus pâle repasse au-dessus du seuil de contraste.** Il donnait 2,00:1 sur le thème par défaut et 2,19:1 sur le thème SF, là où la norme en demande 4,5 — et il habille 332 endroits, surtout du 10 px, c'est-à-dire la taille qui en a le plus besoin. Les quatre thèmes sont relevés avec des valeurs calculées plutôt que choisies à l'œil : luminosité montée pas à pas, teinte et saturation conservées, jusqu'au premier point qui passe.
- **« Supprimer » ne ressemble plus à « Exporter ».** Dans la barre du synopsis, les trois boutons portaient exactement les mêmes classes ; seul le survol distinguait le geste irréversible — un état qui n'existe ni au repos ni au doigt. Il prend la couleur d'alerte en permanence, un séparateur l'écarte de ses voisins, et sa zone tactile passe à 44 px sans que son dessin ne change.
- **Les messages éphémères se font enfin entendre.** Chacun portait bien une annonce pour les lecteurs d'écran, mais il la portait **avant** d'entrer dans la page, texte déjà en place : or un lecteur d'écran annonce ce qui change dans une région déjà présente, pas une région qui arrive remplie. Ils étaient donc muets alors que le code semblait correct. C'est désormais leur conteneur, permanent, qui porte l'annonce.
- **Le bouton « Liens manquants » du plateau retrouve son nom.** L'étiquette accessible qu'on lui passait depuis la 0.10.6 était jetée en silence : le composant ne déclarait pas ce paramètre. Comme on venait de lui retirer son texte, il n'avait plus de nom du tout.
- **Les intitulés de colonne du chapitrage ne se coupent plus.** « ÉLÉMENTS MINEURS/AMBI… », « TEM… » : on ne pouvait pas savoir ce qu'une colonne contenait sans l'élargir, et l'infobulle n'existe pas au doigt. Ils tiennent sur deux lignes.
- **Le texte posé sur une couverture reste lisible quelle que soit l'image.** Il prenait sa couleur dans les jetons du thème, pensés pour le fond sombre de l'application, alors qu'il se lit par-dessus une illustration choisie librement : le contraste dépendait du hasard. Couleur claire fixe, ombre portée, et voile renforcé sous le texte.
- **Trois détails de rédaction** : « − 1 mots » accorde son pluriel, un chapitre vide se lit en zéro minute et non en une, et « sauvegardé » n'est plus affiché deux fois au même instant dans l'éditeur — la barre du bas garde sa pastille et ne reprend le mot que lorsqu'il y a quelque chose à signaler.

### Changements

- **L'échelle typographique perd ses demi-pixels.** Vingt-sept tailles coexistaient, dont dix séparées par des demi-pixels : un écart qu'aucun œil ne perçoit, mais qui produit du désordre sans produire de sens. 196 emplois ramenés à la valeur entière la plus proche, vingt tailles restantes, toutes en pixels entiers.

---

## [0.13.3] — 2026-10-20

### Corrections

- **La zone de saisie d'une case ne porte plus aucun décor.** Il restait un fond légèrement plus clair, dernier vestige des trois habillages qui se sont succédé là — un contour, un fond, un anneau de focus — tous ajoutés au cadre que la case dessine déjà. Le cadre de la case suffit, et le curseur dit où l'on tape.

---

## [0.13.2] — 2026-10-20

### Corrections

- **Le second cadre venait d'ailleurs : l'anneau de focus.** La règle d'accessibilité qui souligne l'élément actif au clavier s'appliquait aussi aux zones de saisie — les navigateurs l'accordent même au clic, puisqu'on va y taper. Dans une case du chapitrage, elle encadrait la **zone de texte**, haute comme son contenu et aux coins arrondis, pendant que la sélection encadrait la **case entière**, haute comme la ligne : deux boîtes de tailles différentes, l'une sous l'autre. L'écart ne se voit que sur une ligne haute, quand une colonne voisine est longue — ce qui explique qu'il ait survécu à deux corrections.

  Les surfaces d'écriture n'ont plus cet anneau : le curseur dit déjà où l'on tape, et la case porte son propre cadre. Les boutons et les liens le gardent.

- **L'anneau de focus n'impose plus ses coins arrondis** à ce qu'il entoure : il épouse la forme de l'élément.

---

## [0.13.1] — 2026-10-20

### Corrections

- **Le second cadre du chapitrage disparaît pour de bon.** La 0.11.3 avait retiré le mauvais : celui qui restait venait de la case d'ancrage, qui recevait un anneau intérieur de 2 px **en plus** du trait de son périmètre, à deux pixels de lui. Sur une case seule, deux cadres concentriques pour désigner la même case ; sur une sélection de plusieurs lignes, un cadre autour de l'ensemble plus un cadre autour de la première — ce qui se lit comme deux boîtes empilées. L'ancrage se signale maintenant sans rien ajouter : c'est la seule case de la sélection qui ne reçoit pas le voile d'accent, comme dans un tableur.

---

## [0.13.0] — 2026-10-16

### Changements

- **Une navigation ne coûte plus quatre allers-retours distants avant de commencer.** Chaque changement de page interrogeait le serveur d'authentification Supabase **trois fois** — le garde-route, la mise en page de l'application, puis la page — et lisait en plus la table `profiles` pour vérifier l'état du compte. Quatre attentes réseau empilées, chacune avant la suivante, avant que la moindre donnée de la page ne soit demandée.

  Le projet signe ses jetons avec une clé asymétrique. La signature se vérifie donc **sur place**, avec la clé publique mise en cache : même garantie, aucun réseau. Les trois vérifications deviennent gratuites. Le garde-route ne retombe sur l'appel distant que dans le cas où il sert vraiment à quelque chose — un jeton périmé à renouveler.

  Quant à l'état du compte, un témoin de dix minutes mémorise la réponse au lieu de reposer la question à chaque page.

- **Un compte supprimé depuis un autre appareil est désormais déconnecté dans les dix minutes**, au lieu de l'être à la page suivante. C'est la contrepartie du témoin ci-dessus. Une suppression faite depuis l'appareil courant déconnecte toujours sur-le-champ, et les données restent protégées par les règles d'accès de la base dans l'intervalle.

---

## [0.12.2] — 2026-10-16

### Corrections

- **Les raccourcis typographiques fonctionnent enfin.** Livrés en 0.12.0, ils ne pouvaient pas se déclencher : l'éditeur portait `enableInputRules: false`, qui coupe **toutes** les règles de saisie — les nôtres comprises. Rien ne le signalait, ni à la compilation ni à l'exécution. Le drapeau accepte une liste d'extensions plutôt qu'un simple booléen : seules celles de la typographie française sont désormais autorisées. Les règles markdown de StarterKit restent éteintes, ce pour quoi le drapeau existait — dans un roman, `- ` ouvrirait une liste à chaque réplique et `---` tracerait un filet au lieu d'un cadratin.

---

## [0.12.1] — 2026-10-16

### Changements

- **Les raccourcis typographiques valent partout où l'on écrit** : le synopsis et les cellules du chapitrage les reçoivent à leur tour. Ils n'avaient été branchés que sur l'éditeur du roman et s'arrêtaient à sa porte, alors qu'on y rédige aussi des répliques et des résumés de scène.

---

## [0.12.0] — 2026-10-16

### Ajouts

- **La typographie française se tape au clavier.** Un clavier ne porte ni guillemets français, ni cadratin, ni demi-cadratin — les trois signes dont un roman français a le plus besoin. Trois raccourcis, dans l'éditeur : `""` donne `«` ou `»` selon qu'un guillemet attend sa fermeture, `--` donne un demi-cadratin `–`, `---` un cadratin `—` pour les tirets de dialogue. Les guillemets reçoivent l'espace fine insécable qu'exige la typographie française — « comme ceci » — sans quoi le chevron part seul à la ligne. Les règles reconnaissent aussi les guillemets courbes et les tirets longs que la ponctuation intelligente d'iOS produit d'elle-même : les raccourcis fonctionnent donc au doigt sur iPad, pas seulement au clavier physique.
- **Chaque page annonce son chargement.** Un squelette apparaît dès le clic, au lieu d'attendre que la page soit prête.

### Corrections

- **Un bouton pressé répond, à la souris aussi.** L'enfoncement n'avait été ajouté que pour le tactile. Or il manque là où il manque aussi : au survol, la souris apprend qu'un élément est cliquable, jamais que le clic a été reçu.
- **Les changements de page ne donnent plus l'impression d'être ignorés.** Aucune route n'avait de frontière de chargement : le routeur restait sur la page précédente, figée, le temps que les requêtes aboutissent — rien ne bougeait, et l'on cliquait une seconde fois en croyant n'avoir pas cliqué. La page n'arrive pas plus vite, mais la transition commence à l'instant du clic. Le squelette n'apparaît qu'après 150 ms : en dessous, un affichage qui surgit et s'efface aussitôt se lit comme un clignotement, plus désagréable que l'attente qu'il masque.

---

## [0.11.3] — 2026-10-11

### Corrections

- **Une case en cours d'édition n'a plus qu'un seul cadre.** Il y en avait deux, emboîtés à quelques pixels l'un de l'autre pour désigner le même endroit : celui que la case dessine elle-même, et un second posé autour de la zone de texte. Le cadre de la case reste — il épouse ses bords — et le texte n'en porte plus. Un fond à peine plus clair suffit à dire que la saisie est ouverte.

---

## [0.11.2] — 2026-10-07

### Corrections

- **Le chapitrage défile de nouveau au doigt.** La poignée de ligne porte un glisser-déposer natif, qui n'existe pas sur Safari iOS — il n'y réordonnait donc rien. Mais depuis qu'elle est rendue visible en permanence sur tactile, elle forme une bande de 26 px sur toute la hauteur du tableau, à gauche, exactement là où le pouce se pose : elle y captait le geste et bloquait le défilement. Le glisser natif est réservé à la souris, et le menu de la ligne gagne **Monter** et **Descendre**, qui font le même travail.
- **Le dézoome du plateau répond tout de suite sur iPad.** Chaque image du pincement déclenchait un rendu complet de la surface — toutes les vignettes, tous les liens, reconstruits soixante fois par seconde. Le geste décrochait : on écartait les doigts, rien ne bougeait, puis le plateau rattrapait d'un bond, au point de douter qu'il ait compris. Pendant le geste, seules trois propriétés changent réellement — les deux plans et le calage de la grille : elles sont désormais écrites directement, et l'état n'est mis à jour qu'au relâchement.

---

## [0.11.1] — 2026-10-07

### Changements

- **Le tableau de bord montre enfin le rapport entre le réglage et la réalité.** Les paramètres du roman promettent une date de fin — ce qui reste à écrire divisé par le rythme déclaré. Le tableau de bord en projetait une autre, tirée du rythme réellement tenu, sans jamais nommer le plan dont elle s'écarte : deux pages annonçaient deux dates à des années d'intervalle et aucune ne disait à quoi l'autre répondait. Elles figurent maintenant côte à côte, **Fin prévue** et **Au rythme actuel**, et le rythme se lit « 221 mots/j · 1 500 visés ». L'écart entre les deux est l'information qu'on vient chercher.
- **« Restant » a cédé sa place** : la barre d'avancement juste au-dessus l'énonce déjà, mots écrits sur objectif.

---

## [0.11.0] — 2026-10-07

### Changements

- **Le tableau de bord n'a plus de date de départ.** Tout se mesurait jusqu'ici sur la fenêtre « depuis l'activation » — une date posée automatiquement au moment où l'on rend un roman actif, que rien ne permettait de corriger. Un roman activé des semaines avant la première séance d'écriture traînait un déficit impossible à rattraper : des milliers de mots « attendus » pour des jours où personne n'avait prévu d'écrire. Le statut annonçait « en retard » et n'avait aucun moyen d'annoncer autre chose.
- **L'avancement se lit sur le roman entier** — les mots écrits sur l'objectif total — au lieu d'un décompte partant d'une date arbitraire.
- **Le rythme se mesure sur les sept derniers jours glissants**, une fenêtre qui avance avec le temps et qu'aucune date passée ne leste. S'arrêter une semaine se voit, et se rattrape.

---

## [0.10.11] — 2026-10-07

### Corrections

- **Le tableau de bord lit enfin le rythme réglé dans les paramètres du roman.** Les colonnes « mots par jour » et « jours par semaine » n'étaient pas demandées à la requête : elles arrivaient toujours indéfinies, et le calcul retombait en silence sur sa valeur par défaut de 500 mots par jour, sept jours sur sept. Un roman réglé à 1 500 mots par jour était donc jugé sur 500 — et la page des paramètres affichait une estimation que le tableau de bord contredisait, sans que rien ne signale le désaccord.

---

## [0.10.10] — 2026-09-06

### Corrections

- **Une fiche posée sur le plateau arrive devant, sans exception.** La 0.10.8 avait corrigé la profondeur fixe, mais une seconde règle envoyait toujours certaines fiches au fond : une fiche de géographie illustrée était traitée comme une carte de décor, si bien que poser un lieu le faisait disparaître sous le reste. Une carte reste un décor, mais c'est un choix qui appartient à qui la pose — la barre d'empilement l'envoie à l'arrière d'un geste. Ce qu'on vient de demander doit d'abord se voir.

### Changements

- **La fiche posée arrive sélectionnée.** Sur un plateau chargé, c'est ce qui dit où elle a atterri.

---

## [0.10.9] — 2026-09-06

### Corrections

- **La feuille de styles ne compilait plus en développement.** Un sélecteur écrit `[data-selected="1"]` perdait ses guillemets à la minification, et le compilateur refusait alors la valeur purement numérique qui en résultait — faisant échouer **toute** la feuille. Le serveur servait silencieusement la dernière version valide : des correctifs entiers restaient invisibles sans qu'aucune erreur n'apparaisse à l'écran. Le sélecteur teste désormais la présence de l'attribut, qui n'est posé que sur l'objet sélectionné. La compilation de production, elle, n'était pas affectée.
- **Encore un peu plus de place pour le texte sur téléphone** : la feuille se rapproche des bords et son rembourrage descend à 14 px. Le texte occupe 337 px sur un écran de 375 — 90 % de la largeur, contre la moitié il y a deux versions.

### Ajouts

- **Un bouton pressé répond, au doigt.** Tout le vocabulaire de l'interface reposait sur le survol : sans souris, appuyer ne produisait rien de visible et on doutait d'avoir cliqué. Deux réponses complémentaires : le halo natif du système, teinté à l'accent plutôt que laissé au gris par défaut — presque invisible sur fond sombre —, et un assombrissement franc pendant l'appui. L'opacité seule, jamais une transformation : elle ne déplace rien et ne peut casser aucune mise en page. À la souris, rien ne change.

---

## [0.10.8] — 2026-09-06

### Corrections

- **Le texte respire enfin sur téléphone.** La feuille de l'éditeur gardait les marges d'un livre imprimé : 64 px de marge extérieure plus 64 px de rembourrage laissaient **183 px de texte sur un écran de 375** — quatre ou cinq mots par ligne, tout écrasé au centre. Il en reste 323. Un correctif antérieur visait juste mais était écrit avant la règle qu'il devait corriger : à spécificité égale, c'est la dernière qui gagne, et il n'avait jamais rien changé à l'affichage.
- **Une fiche posée sur le plateau arrive devant, plus derrière.** Elle recevait une profondeur fixe, indifférente à la pile : dès que quoi que ce soit avait été mis au premier plan, la nouvelle fiche apparaissait dessous — parfois complètement cachée. Une carte, elle, reste un fond et continue de passer dessous.

### Changements

- **Le plateau se dézoome deux fois plus loin** — jusqu'à 10 % au lieu de 20 %. La vue restait collée à ce que le plateau contient, sans marge autour pour poser un groupe à l'écart ou juger d'un ensemble. En dessous de 35 %, les poignées et les points de liaison cessent de compenser le zoom et rapetissent avec le reste : à ce niveau on navigue, on ne bricole plus.

---

## [0.10.7] — 2026-09-06

### Corrections

- **Les jours du calendrier ne se chevauchent plus sur iPhone.** La vraie cause n'était pas le survol collant corrigé en 0.10.6 : sur 375 px, les sept colonnes font 41 px de large, mais une hauteur minimale de 54 px était imposée à chaque case — et comme elle doit rester carrée, c'est sa LARGEUR qui s'étirait à 54. Chaque case mordait ainsi de 9 px sur ses deux voisines. Elle ne peut désormais plus dépasser sa colonne.
- **Le numéro du jour reste lisible quand une date porte un jalon.** Dans 42 px, le titre du jalon était tronqué à deux lettres — illisible — et recouvrait le numéro du jour. Sur petit écran il ne reste que la pastille de couleur ; le détail du jour, juste au-dessous, énonce le jalon en toutes lettres.
- **« 4 joursd'affilée » retrouve son espace.** L'espace tombait juste avant un retour à la ligne, et JSX le supprimait.

---

## [0.10.6] — 2026-09-06

### Corrections

- **Le zoom à deux doigts fonctionne même quand un doigt tombe sur une étiquette.** L'étiquette arrête la propagation de l'appui pour gérer sa propre sélection ; le plateau, qui écoutait en phase remontante, ne voyait donc jamais le second doigt et croyait à un simple déplacement. Il écoute désormais en phase descendante, où rien ne peut lui cacher un doigt. Au passage, déplacer une vignette, la redimensionner ou tirer une flèche s'interrompent dès qu'un second doigt se pose : ces gestes appartiennent au zoom.
- **La fin d'un panneau de l'éditeur n'est plus mangée par le rail.** Sur téléphone, la dernière scène — ou le dernier chapitre, la dernière fiche — se cachait derrière les boutons Chapitres / Infos / Scènes / Univers, qui flottent au-dessus du contenu sans qu'aucune place leur soit réservée. Les quatre panneaux gardent maintenant cette hauteur libre sous eux, encoche de l'iPhone comprise.
- **Les cases du calendrier ne se chevauchent plus sur iPhone.** Deux causes cumulées : une hauteur minimale de 54 px qui se battait avec des colonnes carrées de 41 px de large, et surtout un effet de survol qui soulève la case — iOS garde le survol collé après un appui, laissant la case touchée en l'air, ombrée, par-dessus ses voisines. Le même piège guettait les boutons et les cartes du tableau de bord : l'effet est désormais réservé aux appareils qui savent réellement survoler.

### Changements

- **Le bouton « Liens manquants » du plateau perd son libellé** et ne garde que son icône. La barre d'outils gagne une fonction à chaque version et débordait sur les écrans étroits ; l'intitulé reste lisible par les lecteurs d'écran et au survol.

---

## [0.10.5] — 2026-09-06

### Corrections

- **La poignée d'une flèche sélectionnée se saisit au doigt.** Elle faisait 6 px de rayon — suffisant à la souris, introuvable au doigt — et rétrécissait encore au dézoome, puisqu'elle vit dans le plan transformé du plateau. Elle garde désormais une taille constante à l'écran, plus généreuse sur tactile.
- **Une flèche se sélectionne sans viser au pixel.** Sa zone de saisie invisible faisait 14 px de large et maigrissait elle aussi avec le zoom. Elle passe à 30 px sur écran tactile, à taille constante.

---

## [0.10.4] — 2026-09-06

### Corrections

- **On peut de nouveau poser une fiche sur le plateau depuis un iPad.** Le glisser-déposer HTML5 n'existe pas sur Safari iOS — l'événement de départ n'y est jamais émis — et la palette ne fonctionnait donc pas du tout : la fonctionnalité entière était hors d'atteinte. Chaque fiche porte désormais un bouton qui la dépose au centre de la vue, à charge de la déplacer ensuite au doigt. Il est présent partout : au doigt c'est le seul chemin, à la souris c'est un raccourci.
- **Les poignées des vignettes réapparaissent sur écran tactile.** Redimensionnement et points de liaison ne se révélaient qu'au survol — un geste qui n'existe pas au doigt : ils étaient donc invisibles en permanence, et tirer une flèche impossible. Ils restent discrets au repos et se révèlent pleinement sur l'objet sélectionné, sans quoi un plateau chargé se couvrirait de points.

### Changements

- **La barre supérieure se resserre sur écran tactile** — 46 px au lieu de 60 — et le fil d'Ariane y perd son « Autris / », qui répétait ce que la navigation dit déjà. Cette hauteur est prise sur le plateau, où elle manque.

---

## [0.10.3] — 2026-09-06

### Corrections

- **Le chapitrage défile enfin horizontalement au doigt.** Chaque case appelait `preventDefault()` sur l'appui — utile à la souris, où ça empêche la sélection de texte, mais au doigt ça annule le défilement natif du navigateur. Le tableau, plus large que l'écran, ne se parcourait donc qu'avec la barre maison.
- **La poignée de ligne était invisible sur écran tactile.** Elle n'apparaissait qu'au survol — un geste qui n'existe pas au doigt. Elle est désormais toujours visible et passe de 14 à 26 px de large.
- **La barre de défilement horizontale maison disparaît sur écran tactile.** Elle est devenue inutile, le doigt faisant défiler directement, et elle était surtout nuisible : collée en bas, elle occupait la zone où iOS attend son propre geste de changement d'application.

---

## [0.10.2] — 2026-09-06

### Ajouts

- **L'appui long remplace le clic droit** sur écran tactile. La palette de couleurs d'une case du chapitrage ne s'ouvrait qu'au clic droit — un geste qui n'existe pas au doigt : la fonctionnalité était présente et inatteignable sur iPad. Deux garde-fous : le doigt doit rester immobile, sinon c'est un défilement ; et la souris est ignorée, parce qu'elle a déjà son clic droit et qu'un clic maintenu qui ouvre un menu serait une surprise désagréable.

### Changements

- **Sur tablette, la fiche ouverte se superpose au plateau** au lieu de le comprimer. Le panneau fait 480 px : sur un iPad en portrait il n'en restait que 354 pour le plateau. Un voile derrière le referme, comme partout ailleurs.

---

## [0.10.1] — 2026-09-05

### Ajouts

- **Le chapitrage répond au doigt.** C'est la seule autre vue qu'une tablette utilise vraiment, et elle restait aveugle au tactile : ni sélection d'une plage de cases, ni redimensionnement de colonne. Elle passe aux Pointer Events, comme le plateau.
- **La poignée de redimensionnement s'élargit là où le doigt sert** — 4 px se visent à la souris, jamais au doigt. Elle passe à 18 px sur écran tactile, en débordant vers l'intérieur pour ne pas décaler la colonne voisine.

### Changements

- **Au doigt, un glisser dans le tableau le fait défiler** au lieu de tracer un rectangle de sélection. Les deux gestes se disputaient le même mouvement, et sur un tableau plus large que l'écran c'est le défilement qui compte. La souris et le stylet tracent toujours.
- Le panneau « chercher et trier » du plateau se ferme dès qu'on touche à côté : il attendait un `mousedown`, qu'iOS ne synthétise qu'après le relâchement.

---

## [0.10.0] — 2026-09-05

### Ajouts

- **Le plateau répond au doigt.** Il n'écoutait que la souris — vingt gestionnaires `mousedown`, `mousemove`, `mouseup` — des événements qui ne se déclenchent pas au doigt sur iOS, ou avec du retard et sans les gestes à plusieurs doigts. Il était donc inutilisable sur iPad, y compris sur un iPad Pro en paysage, plus large qu'un ordinateur portable. Tout passe désormais par les Pointer Events, qui unifient souris, doigt et stylet.
- **Pincer pour zoomer, deux doigts pour déplacer.** Le zoom est ancré sur le milieu des deux doigts, et ce milieu se déplace : les deux gestes se composent en un seul.
- Un glisser interrompu par le système — balayage depuis le bord, appel entrant — se termine proprement. Sans ça, le plateau serait resté collé au doigt.

### Corrections

- La mini-carte répond elle aussi au doigt : son clic pour se déplacer ne se déclenchait pas.

---

## [0.9.5] — 2026-09-05

### Ajouts

- **Les écrans qui demandent de la place le disent.** Le chapitrage et les scènes ne se réduisent pas à 375 px — l'un est un tableau de colonnes larges à sélection multiple, l'autre une mise en page en colonnes. Les rétrécir n'en ferait pas des versions mobiles, seulement des versions inutilisables portant le même nom. Sur téléphone ils affichent désormais ce qu'ils sont, où les retrouver, et proposent le synopsis — qui, lui, est du texte et passe très bien.

### Changements

- **Le World Building ouvre sur sa bibliothèque sur téléphone**, plus sur le plateau. Une surface infinie qu'on manipule à la souris n'a rien à offrir sur un écran de téléphone, alors que les fiches s'y lisent sans peine. Le mode choisi au bureau reste intact : c'est un affichage dérivé, pas un réglage écrasé.

---

## [0.9.4] — 2026-09-05

### Changements

- **L'en-tête de l'éditeur est dimensionnée pour le doigt.** Elle faisait 40 px de haut et le retour à l'accueil 20 px de côté — une cible de la taille d'un timbre. La barre passe à 56 px, la maison à 44 px de cible pour 18 px de dessin, et le fil d'Ariane à 15 px.
- **Le titre du chapitre cesse d'être écrasé.** Le libellé du statut prenait 70 px sur un écran de 375, autant que le titre du chapitre — qui dit lui où l'on écrit et se retrouvait réduit à trois lettres. Sur petit écran la pastille se réduit à son point ; son nom reste en infobulle et pour la synthèse vocale, et l'appui continue de le changer.
- **L'indicateur d'enregistrement perd son fond coloré sur téléphone** : un ✓ dans une pastille verte ressemble à un bouton à presser, alors que c'est un constat. Au bureau, rien ne change.

---

## [0.9.3] — 2026-09-05

### Changements

- **La boîte à idées est enfin composée pour un téléphone, pas rétrécie depuis un bureau.** Le texte d'une note faisait 14 px et sa date 11 px — de la densité d'écran large posée sur 375 px. Les corps passent à 16,5 px pour les notes, 17 px dans l'écran d'écriture, 12,5 px pour les dates, avec des interlignes plus généreux et des lignes plus hautes. On voit six notes au lieu de neuf : c'est le bon échange.
- Le bouton d'écriture passe à 60 px, les entrées de menu à 15 px, et le va-et-vient « à trier / rangées » à 40 px de haut. Au bureau, rien ne change.

---

## [0.9.2] — 2026-09-05

### Corrections

- **La coche qui rangeait la note a disparu.** Dans un écran où l'on écrit, une coche veut dire « valider » — on rangeait donc ses notes en croyant les enregistrer, et l'écran renvoyait à une liste qui les disait ensuite absentes. Or il n'y a rien à valider : le texte s'enregistre seul. Ranger et supprimer passent derrière un menu, avec des mots. L'état d'écriture se dit lui aussi en toutes lettres — « enregistré » plutôt qu'un signe.
- **Les idées rangées redeviennent atteignables.** Le va-et-vient « à trier / rangées » est une navigation, pas un filtre : replié derrière la loupe en 0.8.4, il rendait les idées rangées introuvables. Il est à l'écran dès qu'il y a quelque chose de rangé.
- **La liste ne prétend plus être vide quand tout est rangé.** Elle dit « Rien à trier : tout est rangé » et propose de voir les idées concernées.

---

## [0.9.1] — 2026-09-05

### Corrections

- **La liste des idées se recharge en revenant d'une note.** Le routeur la resservait depuis son cache : le texte qu'on venait d'écrire n'apparaissait pas, un rangement fait dans la note était ignoré, et une note toute neuve restait invisible. Tous les retours rafraîchissent désormais.
- **Le « + » est centré dans son disque.** C'était le caractère « + » lui-même : son centre optique n'est pas son centre géométrique. Un trait dessiné règle ça.

---

## [0.9.0] — 2026-08-31

### Changements

- **La boîte à idées passe au modèle des applications de notes : deux écrans, pas un.** Elle était bâtie comme un formulaire web — un champ de saisie posé en haut, une liste en dessous. Les corrections successives déplaçaient les filtres et aplatissaient les cartes sans jamais toucher à cette structure.
- **La liste occupe l'écran**, et un bouton « + » flottant ouvre une note **en plein écran**, clavier déjà ouvert.
- **Toucher une note l'ouvre**, en plein écran et modifiable. C'est la vraie conséquence du changement : une idée n'était pas corrigeable une fois écrite, la question ne se pose plus.
- **Plus rien à valider.** Le texte s'enregistre tout seul, et une note neuve n'est créée en base qu'à la première frappe — ouvrir puis revenir ne laisse aucune note vide derrière soi.
- **Une seule action reste sur la ligne : ranger.** C'est le geste répété de cet écran, dont la raison d'être est le tri ; ouvrir la note pour ça demanderait trois gestes au lieu d'un. Rattacher un projet et supprimer vivent dans la note.
- La barre de navigation s'efface sur l'écran de note, comme dans l'éditeur de roman : on en sort par sa propre flèche de retour.

---

## [0.8.4] — 2026-08-31

### Changements

- **La boîte à idées devient une liste, pas une pile de cartes.** Chaque idée était encadrée : une bordure, un fond, deux rembourrages et une marge — près de 50 px par note pour ne rien dire de plus. En lignes séparées d'un filet, on voit **huit notes au lieu de quatre**, et la liste coule au lieu de s'empiler.
- **Chercher et trier montent dans l'en-tête, repliés.** Ils vivaient entre la saisie et la liste, c'est-à-dire sur le chemin qu'on emprunte dix fois par jour pour noter en dix secondes — alors qu'on ne trie qu'à l'occasion. Un bouton loupe les déplie, et signale d'un liseré doré qu'un filtre est actif.
- Les notes longues sont repliées à **trois lignes** plutôt que six : l'aperçu sert à reconnaître une idée, pas à la relire.

---

## [0.8.3] — 2026-08-31

### Corrections

- **Écrire une idée de plus d'une ligne redevient possible sur téléphone.** Entrée envoyait la note, et le retour à la ligne demandait Maj+Entrée — une combinaison qui n'existe pas sur un clavier tactile. Entrée n'envoie désormais qu'au clavier physique ; au doigt, elle fait ce qu'elle dit, et c'est le bouton qui envoie.

### Ajouts

- **Une recherche dans les idées**, à partir de neuf notes. En dessous, elle occuperait une rangée au-dessus d'une liste qu'on lit d'un coup d'œil.
- **Annuler après coup, au lieu de confirmer avant.** Ranger et supprimer se font sans question, et la pastille propose « Annuler » — huit secondes pour la suppression. Une idée supprimée puis rétablie retrouve son identifiant d'origine. Une confirmation modale à chaque geste était un obstacle permanent pour couvrir l'erreur rare.
- **Les notes longues sont repliées à six lignes**, avec « Lire la suite ». Une idée de vingt lignes occupait tout l'écran et cachait les suivantes, alors que la valeur de cette page est de voir d'un coup ce qu'on a noté.

---

## [0.8.2] — 2026-08-31

### Corrections

- **La boîte à idées cesse d'être surtout du mobilier sur petit écran.** Avant la première note : un titre, un sous-titre, un champ de trois lignes, une rangée de bouton et deux rangées de filtres — environ 320 px des 812 d'un iPhone, pour une page dont l'objet est la liste. Le champ tient maintenant sur une ligne qui grandit avec le texte, le bouton se met à côté, les filtres tiennent sur une rangée, et le sous-titre ne s'affiche qu'au bureau. On voit trois notes au lieu d'une et demie.
- **La tablette reçoit le même traitement que le téléphone.** Le correctif de 0.8.1 ne visait que le téléphone : sur iPad en portrait, chaque note gardait son menu déroulant et ses deux boutons. Le seuil n'est pas « petit écran » mais « écran où la ligne d'actions ne tient pas ».
- **Le filtre par projet n'apparaît qu'à partir de deux projets.** En dessous, il occupait une rangée entière pour ne rien trier.

---

## [0.8.1] — 2026-08-31

### Corrections

- **La boîte à idées tient enfin sur un téléphone.** Chaque note portait un menu de projet et deux boutons poussés à droite : à 44 px la cible tactile, ça dépassait la largeur d'un écran et repartait à la ligne en escalier — le projet s'affichant deux fois au passage, en pastille puis en menu. Sur téléphone, la note ne montre plus que son texte, sa date et son projet ; les actions passent derrière un bouton unique qui les déplie sur place, avec des libellés plutôt que des glyphes.
- **La barre de filtres passe sur deux rangées** sur petit écran au lieu de déborder : le menu des projets prend la largeur, les deux états se partagent la ligne suivante.

---

## [0.8.0] — 2026-08-31

### Ajouts

- **La boîte à idées.** Une idée arrive rarement à son heure : dans le métro, sous la douche, à deux heures du matin. Elle finissait dans les notes du téléphone, dans un carnet, ou nulle part. Un champ, un bouton — pas de titre, pas de catégorie, pas de projet obligatoire : une idée qu'il faut classer avant de l'écrire est une idée perdue. Entrée pour noter, Maj+Entrée pour une nouvelle ligne. Nécessite la migration `migration-ideas.sql`.
- **Une idée sans projet se consulte de partout.** La boîte se lit par utilisatrice, jamais par projet : rattacher un projet sert à s'y retrouver quand la boîte grossit, jamais à cloisonner. Une idée notée sans savoir à quel roman elle appartient reste visible où qu'on aille.
- **Ranger n'est pas supprimer.** Une idée rangée sort de la boîte à trier sans quitter Autris, et se remet à trier d'un geste. La suppression définitive existe, séparément, avec confirmation.
- **« Idées » devient la première entrée de la barre du téléphone**, avant « Écrire » et « Projets » — c'est la raison d'être de cette surface. Elle rejoint aussi la barre latérale au bureau.

---

## [0.7.5] — 2026-08-31

### Corrections

- **Changer de panneau depuis le rail marche enfin du premier coup.** Le panneau restant monté, l'onglet demandé n'était lu qu'à la première ouverture : passer d'« Infos » à « Univers » ne changeait rien, il fallait refermer puis rouvrir. Le rail pilote désormais l'onglet plutôt que de suggérer une valeur de départ.
- **Les onglets du panneau disparaissent sur téléphone.** Le rail du bas *est* la barre d'onglets : la doubler juste au-dessus faisait deux rangées pour le même choix, sur l'écran où la place manque le plus.

---

## [0.7.4] — 2026-08-31

### Corrections

- **La barre de l'éditeur ne se déforme plus sur téléphone.** Le fil d'Ariane comptait trois niveaux — projet, roman, chapitre — qui enroulaient la ligne dans une barre de hauteur fixe : le titre du chapitre, seul à dire où l'on écrit, passait hors champ. Seul le projet en sort ; le roman et le chapitre restent et se tronquent, le roman en premier. La pastille de statut et le bloc de droite ne se laissent plus comprimer.

---

## [0.7.3] — 2026-08-31

### Ajouts

- **Un bouton pour fermer le clavier**, épinglé à droite de la barre de mise en forme. Sans lui, quitter l'écriture demandait de toucher « à côté » du texte — or dès que le chapitre remplit l'écran, il n'y a plus de « à côté » : tout est du texte, et le toucher garde le clavier. Le rail des panneaux devenait inatteignable. Les outils défilent, cette sortie non.

### Changements

- **Le pomodoro disparaît de l'éditeur sur téléphone.** Il occupe la largeur d'un titre de chapitre, sur un écran où le fil d'Ariane n'a déjà pas la place de se lire. C'est un outil de séance de travail, pas de mobilité.
- **« sauvegardé » devient une coche sur téléphone**, et « sauvegarde… » trois points. Même information, cinq fois moins de place — le mot complet reste au bureau, et l'intitulé reste lisible par une synthèse vocale.

---

## [0.7.2] — 2026-08-31

### Changements

- **La barre de mise en forme change de nature sur téléphone.** Celle du bureau flotte, se déplace au glisser, s'ancre à quatre bords et se réduit en pastille — aucun de ces gestes n'existe au doigt, et elle se disputerait la place avec le clavier. Sur téléphone, une barre fixe se pose **juste au-dessus du clavier**, la seule position qui ne demande pas de viser. Elle n'apparaît que pendant la frappe : au repos, elle rendrait le rail des panneaux inaccessible.
- Les deux barres montrent **exactement les mêmes outils**, dans le même ordre, depuis une source unique — deux listes parallèles auraient divergé à la première addition. Sur téléphone elles défilent horizontalement plutôt que d'être triées : décider lesquelles sont « essentielles » créerait deux vocabulaires pour une seule fonction.

---

## [0.7.1] — 2026-08-31

### Ajouts

- **L'éditeur devient utilisable sur téléphone.** Ses deux panneaux — la structure du roman à gauche, le contexte du chapitre à droite — n'avaient pas de place en colonnes sur 375 px : ils disparaissaient, et l'on ne pouvait même plus changer de chapitre. Ils reviennent par un **rail en bas de l'écran** : Chapitres, Infos, Scènes, Univers.
- **Une entrée touchée déplie la page entière.** Un panneau de 280 px superposé à un écran de 375 serait illisible, alors qu'une liste de chapitres ou de scènes se lit très bien en pleine page. On consulte, on ferme, on retourne au texte — et choisir un chapitre referme tout seul.

### Changements

- **Trois boutons de la barre de l'éditeur disparaissent sur téléphone.** Deux pilotaient les panneaux latéraux, qui n'existent pas à cette largeur — le rail les remplace. Le troisième exportait le roman en Word : on le récupère sur l'ordinateur où on l'ouvrira.
- La feuille d'écriture se colle aux bords sur téléphone : 64 px de marge sur 375 px de large, c'était un tiers de la largeur perdu.

---

## [0.7.0] — 2026-08-31

### Ajouts

- **Le socle des versions mobile et tablette.** Autris ne suppose plus un grand écran et une souris. Rien ne change au bureau ; ce qui change, c'est ce qui devient possible ensuite.
- **Une barre de navigation en bas sur téléphone** — Accueil, Écrire, Projets — plutôt qu'une barre latérale de 240 px qui ne laisserait rien à lire, et plutôt qu'un tiroir qui mettrait chaque destination à deux gestes. Elle tient compte de la barre d'accueil des iPhone récents.
- **Un anneau de focus au clavier.** Il n'en existait aucun : au Tab, on ne voyait pas où l'on était. Vrai au bureau, et vrai sur un iPad avec clavier.
- **Des cibles de 44 px là où le doigt sert.** Les boutons à icône font 28 px — sous le seuil où l'on vise juste au doigt. Le bureau garde sa densité : la règle ne s'applique que si l'écran est tactile.

### Changements

- **Le sélecteur de thème ne s'affiche plus sur téléphone.** Ses deux variantes sont posées en bas de l'écran, exactement où vit la barre de navigation — et sur 375 px, une pastille flottante de plus mange une place qu'il n'y a pas. Le thème choisi ailleurs continue de s'appliquer.
- **Le bouton de retour bêta remonte au-dessus de la barre de navigation** sur téléphone, où il se serait retrouvé dessous.
- **La barre latérale se superpose au contenu sur tablette** au lieu de le comprimer, et démarre repliée sur toute largeur de tablette. À 834 px, lui céder 240 px mettait la lecture à l'étroit pour un arbre qu'on ne consulte que par intermittence.
- La hauteur de la barre latérale passe de `100vh` à `100dvh` : sur iOS, `100vh` compte une barre d'adresse qui n'est pas là, et le bas de la colonne passait hors écran.

---

## [0.6.7] — 2026-08-31

### Retraits

- Le panneau des gestes n'explique plus ce que dit une flèche : une flèche se lit sans mode d'emploi. Il ne liste que les gestes, qui eux ne se devinent pas.

---

## [0.6.6] — 2026-08-31

### Ajouts

- **Les gestes du plateau sont écrits quelque part.** Un bouton « ? » ouvre la liste : déplacer, zoomer, lasso, double-clic pour ouvrir une fiche, tirer un lien depuis un bord, annuler. Ces gestes existaient depuis le début sans que rien ne les signale — celle qui ne les connaissait pas ne pouvait pas les découvrir.
- **Un plateau créé s'ouvre avec un mot d'accueil.** Seul le tout premier en recevait un ; les suivants s'ouvraient sur une surface infinie et muette.

### Changements

- **La barre du plateau tient en deux familles.** Les cinq boutons de création — post-it, cadre, texte, forme, image — sont réunis derrière un seul « Ajouter », avec ce que chacun fait écrit à côté. Le reste de la barre sert désormais uniquement à regarder le plateau : chercher, filtrer, recentrer, exporter.
- **« Les liens manquants » quitte le menu « Déplier ».** Elle ne dépliait rien : elle ne pose aucune fiche et agit sur le plateau entier. Elle rejoint la barre, avec le recentrage et l'export.
- **Onze états vides disent quoi faire.** « Aucune fiche », « Aucun projet », « Aucun chapitre » s'arrêtaient au constat, au moment précis où l'on a le plus besoin d'être guidée.
- **L'application ne tutoie plus par endroits.** Quatre textes disaient « tu » quand tout le reste vouvoie. Seule exception, volontaire : « Qu'est-ce que tu ne m'as dit sur toi ? » s'adresse au personnage, pas à l'autrice.

### Corrections

- **La palette de couleurs ne sort plus de l'écran.** La barre contextuelle se calait en supposant une largeur fixe ; les sept pastilles ajoutées en 0.6.0 l'avaient fait plus que doubler. Elle se mesure désormais.

---

## [0.6.5] — 2026-08-31

### Ajouts

- **Les pannes se voient enfin.** Jusqu'ici, un enregistrement raté s'arrêtait sans rien dire : l'image ne s'affichait pas, le lien n'apparaissait pas, et rien ne permettait de distinguer une panne de réseau d'un refus délibéré. Sept endroits parlent désormais, par un message éphémère en bas de l'écran — ajout d'un lien, image de fiche, moodboard, galerie, suppression de chapitre, largeur de colonne, import de manuscrit.
- **Un filet de tests.** 47 tests unitaires sur la logique du World Building, lancés par `npm test`. Ils couvrent la réciprocité des relations, les décalages de génération, les types personnalisés, les noms de fichiers d'export et les filtres du plateau — c'est-à-dire précisément le raisonnement dont une erreur ne se voit pas à l'œil.

### Corrections

- **Un chapitre dont la suppression échoue revient dans le tableau.** Il disparaissait de l'écran sans attendre le serveur et n'était jamais remis : le chapitre restait en base et réapparaissait au chargement suivant, sans explication.
- **52 boutons à icône ont un nom.** Ils ne portaient qu'une infobulle, qui ne s'affiche jamais au toucher et n'est pas lue de façon fiable par un lecteur d'écran.
- **Le retour au tableau de bord depuis les paramètres d'un projet ne recharge plus l'application.**
- L'échec de lecture d'un manuscrit importé n'invite plus à « regarder la console du navigateur » : il dit quels formats sont lus et quoi tenter.

---

## [0.6.4] — 2026-08-31

### Corrections

- **L'onglet « Gantt » est rétabli.** Seul « Post-its » devait quitter la Planification : les post-its ont un ailleurs, sur le plateau du World Building, alors qu'une frise des jalons dans le temps n'existe nulle part dans Autris. L'onglet, son écran d'attente et l'adresse `?view=gantt` reviennent à l'identique.

---

## [0.6.3] — 2026-08-31

### Retraits

- **Les onglets « Post-its » et « Gantt » quittent la Planification.** Ni l'un ni l'autre n'existait autrement que sous la forme d'un écran « arrive bientôt ». Les post-its ont trouvé leur place sur le plateau du World Building, sur une surface libre, à côté des fiches et des liens — en garder un second ici obligerait à choisir où l'on brainstorme. Un favori pointant vers l'un de ces onglets rouvre désormais le chapitrage. *(Gantt est rétabli en 0.6.4 : son retrait n'était pas voulu.)*

---

## [0.6.2] — 2026-08-31

### Corrections

- **La carte « Projets actifs » ne promet plus un tri qui n'existe pas.** Un projet n'a pas d'état d'activité dans Autris — seuls les romans en ont un. Elle s'appelle désormais « Projets », et signale en légende les projets terminés, c'est-à-dire ceux dont tous les romans sont au statut *terminé* ou *publié*.
- **La répartition des romans par étape était fausse.** Elle filtrait sur trois statuts inexistants (`en_cours`, `redaction`, `relecture`) et laissait donc la plupart des romans hors de tout décompte. Elle s'appuie maintenant sur les vraies valeurs : rédaction (*à écrire*, *premier jet*) et réécriture (*révision*, *réécriture*, *correction*).

---

## [0.6.1] — 2026-08-31

### Corrections

- **Les flèches s'arrêtent à nouveau au bord des vignettes** au lieu de venir se planter au milieu du portrait. La hauteur réelle des vignettes n'était jamais mesurée : l'observateur était créé trop tard pour les fiches déjà posées au chargement, et toute la géométrie retombait sur la hauteur stockée — moitié moins qu'une fiche à portrait.
- **Le cadre de la mini-carte tombe juste.** Il souffrait de la même mesure absente : la miniature cadrait sur des vignettes deux fois trop courtes, ce qui faussait l'échelle et la position de la fenêtre.

---

## [0.6.0] — 2026-08-31

### Ajouts

- **Trouver et filtrer sur un plateau.** Un champ de recherche retrouve une fiche par son nom, un cadre par son titre, un post-it par son contenu — et amène la vue dessus. Les filtres isolent une catégorie ou une couleur : ce qui ne correspond pas est **estompé, jamais retiré**, pour que les flèches qui traversent le plateau restent lisibles.
- **Mini-carte** en bas à droite : tout le plateau d'un coup d'œil, avec la fenêtre courante en clair sur un fond assombri. Un clic s'y rend.
- **Export d'un plateau en image** (PNG, densité double). C'est un redessin fidèle — mêmes positions, mêmes couleurs, mêmes courbes — et non une capture d'écran.
- **Couleur des vignettes fiches**, avec la palette des cadres. Applicable à toute une sélection d'un coup : une teinte par maison, par arc, par ce qu'on veut.
- **« Les liens manquants »** dans le menu Déplier : trace les relations entre fiches déjà posées, sans rien ajouter au plateau. Sous la main, jamais automatique.
- **Portrait carré** sur les vignettes de personnages illustrés : un personnage se reconnaît à son visage.
- **Relations et plateaux dans l'export du projet** : `Univers/Relations.md` (toutes les relations, orientées, groupées par sujet) et `Univers/Plateaux.md` (la composition de chaque plateau).
- **Types de liens personnalisés mémorisés.** Un type inventé une fois — « amoureux », « suzerain » — est reproposé ensuite sous « Vos types », au lieu d'être ressaisi à chaque flèche.

### Changements

- **Vocabulaire familial neutre.** Le genre appartient au personnage, pas au lien qui l'unit à un autre : père/mère deviennent **parent**, fils/fille **enfant**, frère/sœur **adelphe**, époux/épouse **mariés** (avec **conjoint** pour l'union sans mariage). Les mots retirés restent lus — réciprocité, dépliage généalogique et arbre généalogique fonctionnent sur les univers déjà écrits. Migration facultative : `migration-wb-links-adelphe.sql`.
- **Flèches à deux pointes uniquement pour les relations symétriques.** « adelphe » se lit pareil des deux bords, « parent » non — son inverse est un autre fait, la filiation. Une double pointe sur un lien asymétrique empêchait de savoir qui était le parent.
- **Un ajout de lien refusé s'explique** au lieu d'échouer en silence : poser « adelphe » alors que la relation existe déjà dans l'autre sens dit maintenant pourquoi.
- **Poignées de lien et de redimensionnement distinctes**, de taille constante quel que soit le zoom, avec un point de liaison sur chacun des quatre bords.
- Les cadres se déplacent à nouveau en cliquant n'importe où dans leur surface.

### Corrections

- **Le total des mots ne passe plus pour la production de la semaine** sur le tableau de bord : le chiffre porte désormais « au total », et l'absence d'écriture se dit en toutes lettres.
- **Le texte libre du plateau se modifie au double-clic**, comme le titre d'un cadre. Le contenu riche avalait l'événement avant qu'il n'atteigne l'objet.
- **Plus de flèche en double** entre deux mêmes vignettes : une relation n'est tracée qu'une fois, et le rendu masque les doublons hérités. Nettoyage facultatif : `migration-wb-board-edges-dedupe.sql`.
- **Le dépliage espace les vignettes selon leur hauteur réelle** — les portraits se chevauchaient.

### Retraits

- **Parenté indirecte retirée du sélecteur de liens** : cousin, oncle, tante, neveu, nièce, grand-parent, belle-famille. Toutes passent par une tierce personne et se déduisent des liens directs, et toutes obligeaient à choisir entre deux mots genrés. « famille (autre) » reste ouvert pour le reste. Les liens déjà écrits avec ces mots continuent d'être lus.

---

## [0.5.0] — 2026-08-26

### Ajouts

- **Les plateaux du World Building.** Ouvrir le World Building donne désormais sur un plateau : une surface infinie où l'on dispose son univers. Les fiches y sont posées par glisser-déposer depuis le panneau de droite, et les liens tracés à la souris **sont** de vraies relations — écrites dans les fiches, visibles partout. Poser une fiche fait apparaître d'elle-même les relations qu'elle entretient déjà avec ce qui est sur le plateau. Nécessite la migration `migration-wb-boards.sql`.
- **Panneau à trois largeurs** : fermé, palette (les fiches à glisser) ou bibliothèque (le World Building tel qu'il a toujours été, au pixel près). Double-clic sur le fond du plateau pour revenir à la vue initiale.
- **Objets du plateau** : post-its à texte riche, textes libres, formes (rectangle, arrondi, ellipse), images, cadres nommés qui emportent leur contenu, et flèches libres entre objets quelconques. Une fiche « Carte » s'affiche en grand, telle quelle, sous les autres — un vrai fond de carte sur lequel poser les lieux.
- **Manipulation** : sélection au lasso (Maj + glisser) et au Maj/Ctrl+clic, alignement et espacement régulier, ordre d'empilement, redimensionnement, copier/coller/dupliquer, **annuler/refaire**. Les outils apparaissent dans une barre flottante collée à la sélection.
- **Plusieurs plateaux par projet** — un plateau principal, plus autant de plateaux thématiques qu'on veut (les familles régnantes, la carte des factions…).
- **Export complet du projet** (Paramètres du projet) : une archive .zip contenant tout — univers, manuscrits, chapitrages et synopsis — en Markdown, directement importable dans Notion.

### Changements

- **Pages légales réécrites.** L'édition du service est anonyme (aucune raison sociale, aucun nom). Une mention explique que le code est écrit avec l'assistance de Claude — la conception, l'expérience et les fonctionnalités restant le fait de l'éditrice — et que c'est cette absence de coût de développement qui permet la gratuité. Nouvelle section « Rien n'est prisonnier d'Autris » : le système n'est pas fermé, les exports existent à chaque étape, et l'export régulier est vivement encouragé.
- Le panneau de fiche est devenu un composant partagé entre l'éditeur de roman et le plateau : une seule mise en page pour un affichage en colonne étroite, avec image, statut, tags et liens modifiables.
- **Relations réciproques.** « Alina sœur de Set » et « Set frère d'Alina » énoncent un seul fait : ils sont désormais reconnus comme tels, fusionnés en une seule flèche à deux pointes sur le plateau et en une seule pastille dans les fiches. Tracer le réciproque d'une relation existante ne crée plus de doublon.
- **Le sens des relations est enfin lisible dans les fiches.** « Eliot est amoureux d'Alina » ne dit rien des sentiments d'Alina : la liste des liens dit maintenant qui est le sujet (« amoureux de Eliot » ou « Eliot De Grace · est amoureux »), avec la phrase complète en infobulle.

### Corrections

- Chapitrage : cliquer sur le **texte** d'une case la sélectionne à nouveau (le contenu riche avalait l'événement avant qu'il n'atteigne la case).
- Chapitrage : la poignée de ligne, trop fine pour être visée, est devenue une vraie prise avec un **menu d'options** — insérer un chapitre au-dessus ou en dessous, colorer la ligne, supprimer le chapitre. La pastille de statut a été décalée et agrandie pour ne plus se superposer à elle.

---

## [0.4.0] — 2026-08-25

### Ajouts

- **Import CSV dans le chapitrage** : bouton « Importer » avec aperçu du fichier, choix de la ligne de départ (clic sur une ligne), détection automatique des en-têtes (tolérante aux accents, majuscules, ponctuation, ligatures) et sélecteur de destination par colonne — chaque colonne du CSV peut être envoyée vers une colonne de base, une colonne perso existante, une nouvelle colonne, ou ignorée. Les lignes s'ajoutent à la suite du tableau.
- **Versions du tableau de planification** : bouton « Versions » pour figer un instantané complet du chapitrage (chapitres, colonnes, cases, couleurs), le consulter en lecture seule, le restaurer (avec sauvegarde automatique de sécurité avant), ou le supprimer. Nécessite la migration `migration-planning-snapshots.sql`.
- **Bouton « Vider » le tableau** : vide le contenu des cases (en gardant les chapitres) ou supprime tous les chapitres — toujours précédé d'une version de sécurité automatique.

### Changements

- **Sélection des cases façon Google Sheets** : clic = sélection, double-clic ou Entrée = édition, cliquer-glisser = sélection rectangulaire, Shift+clic/flèches = étendre, Ctrl+clic = ajouter, flèches = déplacer, Suppr = vider les cases sélectionnées, Échap = désélectionner, clic droit = couleurs. Nouveau visuel : remplissage léger + bordure sur le périmètre de la plage.
- **Tous les dialogues de confirmation sont désormais intégrés à l'app** (suppression de colonnes, chapitres, fiches, images, synopsis, dates butoirs, versions…) : plus aucun `confirm()` natif du navigateur, qui pouvait être bloqué définitivement par « ne plus autoriser ce site à afficher des boîtes de dialogue ».

### Corrections

- Les colonnes personnalisées absentes de l'ordre sauvegardé (créées par l'import, ou orphelines d'anciens imports) apparaissent désormais en fin de tableau au lieu d'être invisibles et insupprimables.
- Import CSV : les inserts groupés n'envoient plus de null dans les colonnes obligatoires (status, themes) ; les messages d'erreur remontent la cause exacte ; deux colonnes CSV pointant vers la même destination ne font plus planter l'écriture.

---

## [0.3.5] — 2026-08-02

### Corrections

- Chapitrage : l'en-tête des colonnes reste visible en haut de l'écran pendant le défilement vertical (elle disparaissait depuis le passage au défilement pleine page de la 0.3.2).

---

## [0.3.4] — 2026-08-02

### Corrections

- Chapitrage : éditer plusieurs cases encore vides d'une colonne personnalisée dans la même session recopiait le contenu de la dernière case éditée dans les autres (visible surtout en collant du texte). Les cases fraîchement créées partageaient un identifiant provisoire commun ; chaque case est désormais identifiée par son couple colonne + chapitre.

---

## [0.3.3] — 2026-07-09

### Changements

- Le statut « ⚠ en retard » du tableau de bord est passé en rouge danger avec halo pulsé (au lieu d'un orange discret qui se fondait dans le décor). L'animation est coupée pour qui préfère les animations réduites.

---

## [0.3.2] — 2026-07-07

### Changements

- **Chapitrage : le tableau respire enfin.** La page de planification défile normalement (le titre et la bande Structure narrative sortent de l'écran au scroll), le tableau prend toute sa hauteur naturelle au lieu d'être enfermé dans une mini-fenêtre.
- **Barre de défilement horizontale custom** pour le tableau : un rail de 16 px toujours visible, collé en bas de l'écran tant que le tableau est affiché. Le pouce se glisse à la souris ou au doigt, un clic sur le rail saute à la position visée — fini la barre Windows fuyante impossible à attraper.
- Barres de défilement globales élargies (14 px) pour être plus faciles à saisir.

### Corrections

- Retrait des dégradés indicateurs de scroll du tableau qui laissaient des bandes verticales fantômes sur toute la hauteur quand on défilait horizontalement.

---

## [0.3.1] — 2026-07-06

### Corrections

- Sidebar : le bouton « + » de « Mes projets » (et le bouton « Créer mon premier projet » du bandeau Premiers pas) ouvre à nouveau le modal de création de projet quand on est déjà sur le dashboard. Il ne faisait plus rien depuis la précédente correction, car cliquer sur un lien vers la même route ne remonte pas le composant — on émet désormais un événement client dédié.

---

## [0.3.0] — 2026-07-06

### Ajouts

- **Sidebar rétractable** (principale + sous-sidebar de planification + sous-sidebar World Building) : bouton bascule persistant dans le Topbar et dans chaque sous-sidebar, état persisté en localStorage, repli automatique sous 900 px de large. Permet de récupérer la largeur d'écran pour visualiser les tableaux du chapitrage.

### Changements

- Barres de défilement thémées (Chrome / Edge / Safari / Firefox) : plus le blanc criard par défaut, elles suivent maintenant les tokens de texte de chaque thème et sont discrètes.

---

## [0.2.0] — 2026-06-23

### Corrections

- Sidebar : le bouton « + » à côté de « Mes projets » ouvre désormais le modal « Nouveau projet » (il ne faisait rien avant — la route `?new=project` n'était pas traitée).

### Retraits

- Toutes les mentions d'abonnement / d'essai gratuit / de Stripe ont été retirées : section « Abonnement » des Paramètres, stats « 3 mois d'essai » de l'onboarding, bandeau du site, paragraphe « Période d'essai » des CGU, sous-traitant Stripe de la politique de confidentialité. Autris est gratuit pendant la bêta.

---

<!-- Modèle pour une release :

## [0.x.y] — AAAA-MM-JJ

### Ajouts
- …

### Changements
- …

### Corrections
- …

### Retraits
- …

-->
