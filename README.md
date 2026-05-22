# Examen Développement Mobile — 3 applications Cordova

Trois applications Android natives développées avec **Apache Cordova** et **Framework7**, dans le cadre de l'examen de Développement Mobile (2026).

| App | Description | Stack | Couleur |
|---|---|---|---|
| **Gestion des Contacts** | Carnet d'adresses avec photo, appel/SMS/email simulés, page Récents | Cordova 15 + F7 + SQLite | Indigo `#6366F1` |
| **Calculateur IMC** | IMC + 4 métriques santé (BMR, poids idéal, masse grasse, calories) | Cordova 15 + F7 + SQLite | Vert santé `#10B981` |
| **To-Do List** | Gestion de tâches avec traçabilité complète des terminées | Cordova 15 + F7 + SQLite | Bleu `#1A73E8` |

---

## Structure du dépôt

```
Examen Dev Mobile/
├── README.md                    # Ce fichier
├── gestion-des-contacts/        # App 1 — Carnet de contacts
├── imc-calculator/              # App 2 — Calculateur IMC
└── todo-list/                   # App 3 — Liste de tâches
```

Chaque sous-projet suit la même structure Cordova :

```
<app>/
├── config.xml                   # Manifeste Cordova (id, permissions, icons, splash)
├── res/
│   ├── icon.png                 # Icône master 1024×1024
│   ├── icon/android/            # Densités Android (ldpi → xxxhdpi)
│   └── screen/android/          # Splash icon
├── www/
│   ├── index.html               # Pages Framework7 (templates inline)
│   ├── css/app.css              # Styles custom (design system)
│   ├── js/
│   │   ├── db.js                # SQLite + LocalStorage fallback
│   │   └── app.js               # Logique app
│   └── lib/                     # Framework7 + icons vendored
└── platforms/android/           # Projet Android natif généré
```

---

## Stack technique commune

| Couche | Choix |
|---|---|
| Plateforme | Apache Cordova 13 + cordova-android 15.0.0 |
| UI | Framework7 9 (theme Material Design) |
| Icons | Framework7 Icons |
| Stockage | SQLite (cordova-sqlite-storage) + LocalStorage fallback |
| Plugins | camera · email-composer · statusbar · splashscreen · vibration · android-permissions |
| Build | Android API 36 (Android 16) — minSdk 24 |
| JDK | OpenJDK 21 (JBR d'Android Studio) |
| Gradle | 8.14.2 |

---

## Prérequis

- **Node.js** ≥ 20.17 (testé 24.11)
- **npm** ≥ 11
- **Cordova** 13 (`npm i -g cordova`)
- **JDK 17+** (Android Studio embarque JBR 21)
- **Android Studio** (avec Android SDK Platform 36)
- **Gradle 8.14.2** (`winget install Gradle.Gradle` ou téléchargement manuel)

Variables d'environnement requises :

```powershell
ANDROID_HOME = C:\Android\Sdk
ANDROID_SDK_ROOT = C:\Android\Sdk
JAVA_HOME = C:\Program Files\Android\Android Studio\jbr
GRADLE_HOME = C:\Gradle\gradle-8.14.2
```

Et dans `Path` :
- `%ANDROID_HOME%\platform-tools`
- `%ANDROID_HOME%\cmdline-tools\latest\bin`
- `%ANDROID_HOME%\emulator`
- `%GRADLE_HOME%\bin`
- `%JAVA_HOME%\bin`

---

## Compiler & installer

Depuis le dossier d'une app (ex. `gestion-des-contacts/`) :

```powershell
# Build l'APK debug
cordova build android

# Installer sur un appareil/émulateur connecté
adb install -r platforms\android\app\build\outputs\apk\debug\app-debug.apk

# Ou tout-en-un (build + install + launch)
cordova run android --device
```

L'APK généré se trouve dans :
`<app>/platforms/android/app/build/outputs/apk/debug/app-debug.apk`

### Pour tester sans téléphone physique

Lancer l'émulateur Android Studio (AVD Manager) puis depuis chaque dossier d'app :

```powershell
cordova run android --emulator
```

Les 3 apps peuvent cohabiter sur le même émulateur ou téléphone — elles ont chacune leur propre `applicationId` :
- `com.examen.gestioncontacts`
- `com.examen.imccalculator`
- `com.examen.todolist`

---

## 📇 Gestion des Contacts

Gestionnaire de contacts complet avec UI inspirée Tecno HiOS.

### Fonctionnalités principales

- **CRUD complet** : créer, lire, modifier, supprimer
- **Recherche live** (par nom, téléphone, email, société)
- **Favoris** marqués d'une étoile
- **Groupes colorés** : Famille / Travail / Amis / École / Autre
- **Photo de profil** via caméra ou galerie (Android Photo Picker)
- **Actions communication simulées** entièrement dans l'app :
  - Appel (écran plein écran style natif Android avec timer animé)
  - SMS (sheet messagerie avec bulles de conversation persistées)
  - Email (composeur À/Sujet/Corps avec animation d'envoi)
- **Page Récents** (icône horloge en haut à droite) : historique de tous les appels avec statut (terminé, sans réponse, manqué) — onglets Tout / Appels manqués
- **Historique SMS persisté** par contact (la conversation réapparaît en réouverture)
- **Mode sombre** automatique + sélecteur de couleur principale (5 thèmes)
- **Avatars colorés** générés par hash du nom (à 1 lettre, style Tecno)
- **Splash screen** custom + icône d'app personnalisée

### Données

- SQLite : `tables contacts, groups, messages, calls`
- LocalStorage en fallback (navigateur ou émulateur sans plugin SQLite)

---

## ⚖️ Calculateur IMC

Calculateur professionnel de l'Indice de Masse Corporelle.

### Fonctionnalités principales

- **Sélection du sexe** par cartes Homme/Femme (icônes SVG)
- **Inputs avec boutons + / −** pour ajuster rapidement âge/poids/taille
- **Speedomètre SVG animé** : aiguille qui pivote vers la valeur exacte (180° d'arc, 5 segments colorés)
- **Catégorie OMS** affichée + message motivationnel personnalisé
- **4 métriques santé calculées** :
  - **Poids idéal** (formule de Lorentz, distincte H/F)
  - **Masse grasse** (formule de Deurenberg, basée IMC/âge/sexe)
  - **Métabolisme de base** (Mifflin-St Jeor)
  - **Besoin calorique journalier** (BMR × 1.2 sédentaire)
- **Tableau de classification OMS** avec 7 catégories colorées (la ligne correspondant à ton IMC est mise en évidence)
- **Interprétation médicale** et **recommandation** professionnelles, rédigées en français médical neutre et bienveillant
- **Historique** des mesures avec date/heure
- **Conseils personnalisés** adaptés à ta catégorie (Alimentation, Activité physique, Hydratation/Sommeil, Suivi médical)
- **Mode sombre**
- **Disclaimer légal** : l'outil ne remplace pas un avis médical

### Formules de référence

- IMC : `poids (kg) / (taille (m))²`
- BMR Mifflin-St Jeor : `10W + 6.25H − 5A + 5` (H) / `−161` (F)
- Lorentz : `H − 100 − (H − 150) / 4` (H) / `/ 2.5` (F)
- Deurenberg : `1.20 × IMC + 0.23 × âge − 10.8 × sexe − 5.4`

---

## ✅ To-Do List

Gestionnaire de tâches avec traçabilité complète.

### Fonctionnalités principales

- **Onglet "En cours"** : tâches groupées par sections temporelles :
  - 🔴 En retard
  - 🔵 Aujourd'hui
  - Demain
  - Cette semaine
  - Plus tard
  - Sans date
- **Onglet "Terminées"** : tâches finies groupées par date de complétion :
  - Aujourd'hui / Hier / Cette semaine / Ce mois / Plus ancien
  - Chaque tâche affiche l'horodatage précis de complétion (`Terminée le 22 mai à 16:43`)
- **Tap sur la checkbox** d'une tâche : elle bascule en Terminées avec animation + toast
- **Bouton ↶ Restaurer** sur les tâches finies : remet la tâche en cours (sans perdre l'historique)
- **Onglet "Stats"** :
  - 4 cards : En cours / Terminées / En retard / Aujourd'hui
  - **Graphique en barres** des tâches terminées sur les 7 derniers jours
  - Répartition par liste (Personnel / Travail / Courses / Maison)
- **Formulaire d'ajout** : titre, notes, échéance (datetime), priorité (Faible/Moyenne/Haute), liste
- **Priorités visuelles** : pastille de couleur par tâche
- **Mode sombre** + bouton de seed (6 tâches d'exemple pour la démo)

### Traçabilité

Chaque tâche conserve dans SQLite :
- `createdAt` (horodatage création)
- `dueAt` (échéance optionnelle)
- `doneAt` (horodatage complétion)
- `updatedAt` (dernière modification)

Une tâche restaurée puis recomplétée garde son nouvel horodatage de complétion mais reste cohérente.

---

## Auteur

**Examen Développement Mobile · 2026**
Email : lahabdoulaye174@gmail.com

---

## Licence

Projet pédagogique, libre d'utilisation pour étude.
