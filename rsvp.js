// === Firebase Init (Compat Version) ===
let db;
try {
    if (!window.firebaseConfig || !window.firebaseConfig.apiKey) {
        throw new Error("firebaseConfig tidak ditemukan atau apiKey kosong.");
    }
    firebase.initializeApp(window.firebaseConfig);
    db = firebase.firestore();
} catch (error) {
    console.error("Firebase config error:", error);
    alert("Konfigurasi Firebase bermasalah. Silakan periksa file config.js.");
}

// === DOM Elements ===
const rsvpFormContainer = document.getElementById("rsvp-form-container");
const loader = document.getElementById("loader");
const successContainer = document.getElementById("success-container");
const rsvpForm = document.getElementById("rsvp-form");
const inputNama = document.getElementById("input-nama");
const inputJumlah = document.getElementById("input-jumlah");
const inputStatus = document.getElementById("input-status");
const statusError = document.getElementById("status-error");
const btnSubmit = document.getElementById("btn-submit");
const statusBtns = document.querySelectorAll(".btn-status");

let contactId = null;

// === Initialization ===
async function init() {
    // Cek parameter ID di URL
    const urlParams = new URLSearchParams(window.location.search);
    contactId = urlParams.get('id');

    if (contactId && db) {
        try {
            const docRef = db.collection("contacts").doc(contactId);
            const docSnap = await docRef.get();

            if (docSnap.exists) {
                const data = docSnap.data();
                inputNama.value = data.nama || "";
                
                // Pre-fill if they already answered before
                if (data.jumlahOrang) inputJumlah.value = data.jumlahOrang;
                if (data.statusHadir === "hadir" || data.statusHadir === "tidak") {
                    setStatus(data.statusHadir);
                }
            } else {
                console.warn("Contact ID not found in database.");
                // Tetap biarkan form kosong
            }
        } catch (error) {
            console.error("Error fetching contact:", error);
        }
    }

    // Sembunyikan loader, tampilkan form
    loader.classList.add("hidden");
    rsvpFormContainer.classList.remove("hidden");

    // Setup Status Buttons
    statusBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            const status = btn.dataset.status;
            setStatus(status);
        });
    });

    // Handle Submit
    rsvpForm.addEventListener("submit", handleSubmit);
}

function setStatus(status) {
    inputStatus.value = status;
    statusError.classList.add("hidden");
    
    // Update UI
    statusBtns.forEach(b => b.classList.remove("active"));
    const activeBtn = document.querySelector(`.btn-status[data-status="${status}"]`);
    if (activeBtn) activeBtn.classList.add("active");
}

async function handleSubmit(e) {
    e.preventDefault();

    if (!inputStatus.value) {
        statusError.classList.remove("hidden");
        return;
    }

    if (!db) return alert("Database belum terhubung.");

    const nama = inputNama.value.trim();
    const jumlahOrang = parseInt(inputJumlah.value, 10);
    const statusHadir = inputStatus.value;

    btnSubmit.disabled = true;
    btnSubmit.textContent = "Mengirim...";

    try {
        const payload = {
            nama,
            jumlahOrang,
            statusHadir,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        if (contactId) {
            // Update kontak yang sudah ada
            await db.collection("contacts").doc(contactId).update(payload);
        } else {
            // Buat kontak baru jika tidak ada ID (Guest umum)
            payload.nohp = ""; // Tidak ada nomer HP
            payload.statusKirim = "sudah"; // Anggap sudah karena mereka isi sendiri
            payload.createdAt = firebase.firestore.FieldValue.serverTimestamp();
            await db.collection("contacts").add(payload);
        }

        // Tampilkan layar sukses
        rsvpFormContainer.classList.add("hidden");
        successContainer.classList.remove("hidden");

    } catch (error) {
        console.error("Error saving RSVP:", error);
        alert("Gagal mengirim konfirmasi. Silakan coba lagi.");
        btnSubmit.disabled = false;
        btnSubmit.textContent = "Kirim Konfirmasi";
    }
}

// Start
init();
