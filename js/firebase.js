// Importar Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";

// Importar Firestore
import {
    getFirestore,
    collection,
    addDoc,
    serverTimestamp,
    getDocs,
    query,
    where,
    orderBy
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
// Configuración de Firebase
const firebaseConfig = {
    apiKey: "AIzaSyDBBHIzZNT5kSkVEUHqBHNElHZ9YQKo-Oc",
    authDomain: "centro-digital-hoteles.firebaseapp.com",
    projectId: "centro-digital-hoteles",
    storageBucket: "centro-digital-hoteles.firebasestorage.app",
    messagingSenderId: "307069696442",
    appId: "1:307069696442:web:c85afb9109ca5955344583"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);

// Inicializar Firestore
const db = getFirestore(app);

// Exportar la base de datos
export {
    db,
    collection,
    addDoc,
    serverTimestamp,
    getDocs,
    query,
    where,
    orderBy
};

console.log("🔥 Firebase y Firestore conectados correctamente");
