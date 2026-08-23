# Neglected Tropical Diseases Drug Discovery Portal
## 📖 Developer Guide (A to Z Architecture & Code Walkthrough)

This guide provides an exhaustive walkthrough of the application's directory structure, database pipelines, and source code files.

---

## 📍 Where is the Code?

You can access and open the complete codebase in your code editor (e.g., VS Code or Cursor) at this location on your Mac:
👉 **`/Users/kishore/Desktop/drug-discovery-app`**

---

## 📁 Directory Structure Overview

Here is the layout of the source files in your project:
```text
drug-discovery-app/
├── .env.local             # Case-sensitive Firebase SDK configuration keys
├── .firebaserc            # Maps the local project to the Firebase Console project ID
├── firebase.json          # Deployment rules and redirects for Firebase Hosting
├── package.json           # Lists project dependencies (React, Firebase, Lucide-React)
├── index.html             # HTML entry point containing SEO metadata & Google Fonts
├── src/
│   ├── main.jsx           # Mounts the React application to the DOM
│   ├── App.jsx            # Router and Global Authentication state listener
│   ├── index.css          # CSS styling stylesheet (glassmorphism layout)
│   ├── components/
│   │   ├── Navbar.jsx          # Vertical navigation sidebar and user status card
│   │   └── FirebaseStatus.jsx  # Status banner showing connection type (Simulated vs Live)
│   ├── services/
│   │   ├── firebaseAuth.js    # Auth service (Sign Up, Sign In, Sign Out, updateProfile)
│   │   └── firebaseDb.js      # Firestore database service & automatic data seeder
│   └── pages/
│       ├── Login.jsx      # Login and Sign Up authentication forms
│       ├── Home.jsx       # Screening Dashboard, project creator, and 5-model modal
│       ├── Platform.jsx   # Bio-GitHub listings for NTD pathogens and history timelines
│       └── Profile.jsx    # Researcher profile settings form (saves to Auth and Firestore)
```

---

## ⚙️ How Firebase is Configured (`.env.local`)
Vite loads environment variables prefixed with `VITE_` from this file. If these keys are present and not empty, the application automatically disables simulated mode and connects to your real live Firebase console:

```env
VITE_FIREBASE_API_KEY=AIzaSyBPFcHfSGEeLNYrkvCqeqouBTVT3npXjTI
VITE_FIREBASE_AUTH_DOMAIN=drug-discovery-app-be0ca.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=drug-discovery-app-be0ca
VITE_FIREBASE_STORAGE_BUCKET=drug-discovery-app-be0ca.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=260808389065
VITE_FIREBASE_APP_ID=1:260808389065:web:e65eb7f3f02ac974eab818
```

---

## 🔍 File-by-File Code Walkthrough

### 1. `src/main.jsx`
* **Purpose**: The bootstrap file.
* **Code Mechanics**:
  * Imports the `React` and `ReactDOM` libraries.
  * Imports `BrowserRouter` from `react-router-dom` to support URL pathing.
  * Imports `index.css` to inject the global styling sheet.
  * Mounts the `<App />` root component inside `<div id="root">` in `index.html`.

### 2. `src/App.jsx`
* **Purpose**: Controls page routing and monitors user authentication state.
* **Code Mechanics**:
  * Implements `useState` to track the currently logged-in `user` object.
  * Uses `useEffect` to trigger `subscribeToAuthChanges` (imported from `firebaseAuth.js`). This listener monitors whether a user is signed in or logged out. When the state changes, it updates the `user` state.
  * Renders a layout wrapper: if the user is **not logged in**, it renders the `<Login />` screen. If **logged in**, it renders the `<Navbar />` on the left, and mounts the active page on the right.
  * Declares paths: `/` loads `<Home />`, `/platform` loads `<Platform />`, and `/profile` loads `<Profile />`.

### 3. `src/services/firebaseAuth.js`
* **Purpose**: Manages user accounts and registration.
* **Code Mechanics**:
  * Checks if the `.env.local` credentials exist. If yes, it initializes the Firebase SDK:
    ```javascript
    firebaseApp = initializeApp(firebaseConfig);
    authInstance = getAuth(firebaseApp);
    firestoreInstance = getFirestore(firebaseApp);
    ```
  * Exports `isLiveFirebase` (a boolean stating if the app is connected to the real backend).
  * Exports four main methods:
    1. `signUp(email, password, displayName)`: registers new users.
    2. `signIn(email, password)`: logs users in.
    3. `logOut()`: ends the active session.
    4. `updateDisplayName(name)`: modifies the user's name in Firebase Auth.
  * **Simulation Fallback**: If keys are missing, these methods use a simulated delay and store credentials in browser `localStorage` under `ntd_simulated_users`, letting the app run offline.

### 4. `src/services/firebaseDb.js`
* **Purpose**: Interacts with Cloud Firestore collections.
* **Code Mechanics**:
  * Imports the Firestore database instance `db` from `firebaseAuth.js`.
  * Exports:
    1. `getProjects(userId)`: Reads user-scoped documents from the `projects` collection. If the user has no documents, it triggers a seed loop to populate the database with default screenings (Cruzipain, Reductase, Decarboxylase).
    2. `addProject(userId, projectData)`: Writes a new screening project to the `projects` collection.
    3. `deleteProject(projectId)`: Deletes a project by document ID.
    4. `getDiseases()`: Queries the `diseases` collection. If empty, it seeds the three tropical disease records (Chagas, Leishmaniasis, Sleeping Sickness) along with their targets, SVGs, and histories.
    5. `getProposalData()`: Queries the `proposals` collection for dossier details.
    6. `getUserProfile(userId)` / `saveUserProfile(userId, data)`: Reads and writes researcher metadata to the `users` collection.

### 5. `src/pages/Login.jsx`
* **Purpose**: Renders the login and registration portals.
* **Code Mechanics**:
  * Manages active tab state (`'signin'` vs `'signup'`).
  * Inputs: email, password, and full name (for registration).
  * Handles submissions by calling the `signIn` or `signUp` methods.
  * **Quick Demo Button**: Clicking "Access with Demo Account" automatically logs the user in with credentials `researcher@dsa2.edu` (which writes to the real database when live!).

### 6. `src/pages/Home.jsx`
* **Purpose**: Renders the project workspace dashboard.
* **Code Mechanics**:
  * Performs a query to load projects scoped to the active user's ID (`user.uid`).
  * Renders metric cards (active projects, average pLDDT score, diseases covered).
  * Contains a search bar and a dropdown to filter projects by disease.
  * **Create Project Modal**: Clicking "New Project" opens a form asking for a name, UniProt ID, description, and pLDDT confidence cutoff.
  * **5-Model Sequential Prediction Modal**: Clicking a project card launches a pop-up detailing the deep learning sequence:
    * *Model 1*: Fetches structure coordinates from AlphaFold.
    * *Model 2*: Detects binding pockets using the custom pLDDT cutoff.
    * *Model 3*: Runs a GNN graph convolution to score pocket geometry.
    * *Model 4*: Computes docking cross-attention affinity.
    * *Model 5*: Filters toxic compounds to rank candidates.

### 7. `src/pages/Platform.jsx`
* **Purpose**: Renders the Neglected Tropical Diseases searchable directory.
* **Code Mechanics**:
  * **Layout**: Styled like a GitHub repository search index page.
  * **Left Sidebar**: Filters diseases by pathogen genus (**Trypanosoma** vs **Leishmania**) and by target proteins (**Cruzipain**, **Reductase**, **Decarboxylase**).
  * **Center List**: Displays matching diseases as repository cards (e.g. `trypanosoma/cruzi-chagas-disease`). It displays key tags, target counts, the top therapeutic drug, and the predicted docking affinity styled as repository star counters (e.g. ⭐ `7.1 pKd`).
  * **Details View**: Clicking a card navigates to a full sub-page. It renders details, target lists, the custom molecular SVG, and a scrollable table of the **Drug Discovery & Investigator History**.

### 8. `src/pages/Profile.jsx`
* **Purpose**: Renders the user profile dashboard.
* **Code Mechanics**:
  * **Left Column**: Displays a profile card showing initials, email, current database status (Live Firebase), and account ID.
  * **Right Column**: Provides settings inputs (Full Name, Position, Institution, and Biography).
  * **Save Handler**: Saves the Full Name to Firebase Auth and the metadata to Firestore (`users/${userId}`), showing a green check success banner.
