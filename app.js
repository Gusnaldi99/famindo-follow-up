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
    alert("Konfigurasi Firebase bermasalah. \nError: " + error.message + "\n\nSilakan periksa file config.js.");
}

// === State & DOM Elements ===
let contactsData = [];
const colRef = db ? db.collection("contacts") : null;

// DOM Elements
const msgTemplate = document.getElementById("msg-template");
const msgPreview = document.getElementById("msg-preview");
const formSingle = document.getElementById("form-add-single");
const formBulk = document.getElementById("form-add-bulk");
const inputNama = document.getElementById("input-nama");
const inputNoHp = document.getElementById("input-nohp");
const inputBulk = document.getElementById("input-bulk");
const bulkResult = document.getElementById("bulk-result");
const tableBody = document.getElementById("table-body");
const emptyState = document.getElementById("empty-state");
const searchInput = document.getElementById("search-input");
const filterStatus = document.getElementById("filter-status");
const btnExport = document.getElementById("btn-export");
const btnPrint = document.getElementById("btn-print");

let currentSortColumn = 'createdAt';
let currentSortDirection = 'desc';

// Stats Elements
const statTotal = document.getElementById("stat-total");
const statSent = document.getElementById("stat-sent");
const statAttend = document.getElementById("stat-attend");
const statAbsent = document.getElementById("stat-absent");
const progressBar = document.getElementById("progress-sent");
const progressText = document.getElementById("progress-text");

// Auth DOM Elements
const loginContainer = document.getElementById("login-container");
const mainApp = document.getElementById("main-app");
const formLogin = document.getElementById("form-login");
const inputEmail = document.getElementById("input-email");
const inputPassword = document.getElementById("input-password");
const loginError = document.getElementById("login-error");
const btnLogout = document.getElementById("btn-logout");

let unsubscribeSnapshot = null;

// === Initialization ===
function init() {
    setupTabs();
    setupTemplate();
    
    // Auth Listener
    firebase.auth().onAuthStateChanged((user) => {
        if (user) {
            // User is signed in
            loginContainer.classList.add("hidden");
            mainApp.classList.remove("hidden");
            
            // Listen to Firebase if initialized
            if (colRef && !unsubscribeSnapshot) {
                unsubscribeSnapshot = colRef.onSnapshot((snapshot) => {
                    contactsData = [];
                    snapshot.docs.forEach(doc => {
                        contactsData.push({ id: doc.id, ...doc.data() });
                    });
                    renderTable();
                    updateStats();
                }, (error) => {
                    console.error("Error fetching data:", error);
                    if(error.code === 'permission-denied') {
                        alert("Akses ke database ditolak. Pastikan Firestore rules Anda mengizinkan read/write untuk authenticated user.");
                    }
                });
            }
        } else {
            // No user is signed in
            loginContainer.classList.remove("hidden");
            mainApp.classList.add("hidden");
            
            if (unsubscribeSnapshot) {
                unsubscribeSnapshot();
                unsubscribeSnapshot = null;
            }
        }
    });

    // Login Event
    formLogin.addEventListener("submit", (e) => {
        e.preventDefault();
        loginError.classList.add("hidden");
        const email = inputEmail.value.trim();
        const password = inputPassword.value.trim();
        
        const btnLogin = document.getElementById("btn-login");
        btnLogin.textContent = "Loading...";
        btnLogin.disabled = true;

        firebase.auth().signInWithEmailAndPassword(email, password)
            .then(() => {
                formLogin.reset();
                btnLogin.textContent = "Login";
                btnLogin.disabled = false;
            })
            .catch((error) => {
                console.error("Login Error:", error);
                
                // Menampilkan pesan error yang lebih spesifik
                if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') {
                    loginError.textContent = "Email atau password salah.";
                } else if (error.code === 'auth/operation-not-allowed') {
                    loginError.textContent = "Metode login Email/Password belum diaktifkan di Firebase Console.";
                } else {
                    loginError.textContent = "Error: " + error.message;
                }
                
                loginError.classList.remove("hidden");
                btnLogin.textContent = "Login";
                btnLogin.disabled = false;
            });
    });

    // Logout Event
    btnLogout.addEventListener("click", () => {
        firebase.auth().signOut();
    });
    
    // Event Listeners
    formSingle.addEventListener("submit", handleAddSingle);
    formBulk.addEventListener("submit", handleAddBulk);
    searchInput.addEventListener("input", renderTable);
    filterStatus.addEventListener("change", renderTable);
    btnExport.addEventListener("click", exportCSV);
    if(btnPrint) btnPrint.addEventListener("click", () => window.print());

    document.querySelectorAll('th.sortable').forEach(th => {
        th.addEventListener('click', () => {
            const column = th.dataset.sort;
            if (currentSortColumn === column) {
                currentSortDirection = currentSortDirection === 'asc' ? 'desc' : 'asc';
            } else {
                currentSortColumn = column;
                currentSortDirection = 'asc';
            }
            renderTable();
        });
    });
}

// === Utility Functions ===
function normalizePhone(phone) {
    // Hapus semua karakter selain angka
    let cleaned = phone.replace(/\D/g, "");
    // Jika diawali 0, ganti jadi 62
    if (cleaned.startsWith("0")) {
        cleaned = "62" + cleaned.substring(1);
    }
    // Jika diawali 8, tambah 62 di depan
    else if (cleaned.startsWith("8")) {
        cleaned = "62" + cleaned;
    }
    return cleaned;
}

function updatePreview() {
    const template = msgTemplate.value;
    const baseUrl = window.location.href.split('?')[0].replace('index.html', '');
    const dummyLink = baseUrl + "rsvp.html?id=contoh-id";
    const preview = template.replace(/{nama}/g, "Budi").replace(/{link}/g, dummyLink);
    msgPreview.textContent = preview;
    localStorage.setItem("wa_template", template);
}

function setupTemplate() {
    const saved = localStorage.getItem("wa_template");
    if (saved) {
        msgTemplate.value = saved;
    }
    updatePreview();
    msgTemplate.addEventListener("input", updatePreview);
}

function setupTabs() {
    const tabBtns = document.querySelectorAll(".tab-btn");
    tabBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            // Remove active classes
            document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
            document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
            
            // Add active class to current
            btn.classList.add("active");
            document.getElementById(btn.dataset.target).classList.add("active");
        });
    });
}

// === CRUD Operations ===
async function handleAddSingle(e) {
    e.preventDefault();
    if (!colRef) return alert("Database belum terhubung.");

    const nama = inputNama.value.trim();
    const nohp = normalizePhone(inputNoHp.value.trim());

    try {
        await colRef.add({
            nama,
            nohp,
            statusKirim: "belum",
            statusHadir: "belum",
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        formSingle.reset();
        inputNama.focus();
    } catch (error) {
        console.error("Error adding doc:", error);
        alert("Gagal menambahkan kontak.");
    }
}

async function handleAddBulk(e) {
    e.preventDefault();
    if (!colRef) return alert("Database belum terhubung.");

    const text = inputBulk.value.trim();
    const lines = text.split('\n');
    const batch = db.batch();
    let successCount = 0;
    let skipCount = 0;

    lines.forEach(line => {
        // Pisahkan by tab atau koma
        let parts = line.split(/\t|,/);
        
        // Fallback: Jika tidak ada tab atau koma, coba pisahkan dengan spasi (berguna untuk data dari WhatsApp/Notes)
        if (parts.length < 2 && line.trim() !== '') {
            const spaceParts = line.trim().split(/\s+/);
            if (spaceParts.length >= 2) {
                const phone = spaceParts.pop(); // Ambil elemen terakhir sebagai nomor HP
                const name = spaceParts.join(" "); // Sisanya sebagai nama
                parts = [name, phone];
            }
        }

        if (parts.length >= 2) {
            const nama = parts[0].trim();
            const nohp = normalizePhone(parts[1].trim());
            
            if (nama && nohp) {
                const newDocRef = colRef.doc();
                batch.set(newDocRef, {
                    nama,
                    nohp,
                    statusKirim: "belum",
                    statusHadir: "belum",
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                successCount++;
            } else {
                skipCount++;
            }
        } else {
            if (line.trim() !== '') skipCount++;
        }
    });

    if (successCount > 0) {
        try {
            await batch.commit();
            bulkResult.innerHTML = `<span style="color:var(--success)">✅ Berhasil import ${successCount} kontak.</span>` + 
                                   (skipCount > 0 ? ` <span style="color:var(--warning)">⚠️ Dilewati: ${skipCount} baris tidak valid.</span>` : '');
            bulkResult.classList.remove("hidden");
            formBulk.reset();
        } catch (error) {
            console.error("Error batch write:", error);
            alert("Gagal melakukan import data.");
        }
    } else {
        bulkResult.innerHTML = `<span style="color:var(--danger)">❌ Tidak ada data valid yang ditemukan untuk diimport. Pastikan format: Nama [tab/koma/spasi] No.HP</span>`;
        bulkResult.classList.remove("hidden");
    }
}

window.updateStatusHadir = async function(id, newStatus) {
    if (!db) return;
    try {
        await colRef.doc(id).update({
            statusHadir: newStatus,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
    } catch (error) {
        console.error("Error update status hadir:", error);
        alert("Gagal update status.");
    }
};

window.sendWA = async function(id, nohp, nama) {
    const template = msgTemplate.value;
    const baseUrl = window.location.href.split('?')[0].replace('index.html', '');
    const rsvpLink = baseUrl + "rsvp.html?id=" + id;
    const msg = template.replace(/{nama}/g, nama).replace(/{link}/g, rsvpLink);
    const encodedMsg = encodeURIComponent(msg);
    const waLink = `https://wa.me/${nohp}?text=${encodedMsg}`;
    
    // Buka tab baru WA
    window.open(waLink, '_blank');

    // Update status jadi "sudah"
    if (db) {
        try {
            await colRef.doc(id).update({
                statusKirim: "sudah",
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (error) {
            console.error("Error update status kirim:", error);
        }
    }
};

window.deleteContact = async function(id, nama) {
    if (confirm(`Yakin ingin menghapus kontak "${nama}"?`)) {
        if (!db) return;
        try {
            await colRef.doc(id).delete();
        } catch (error) {
            console.error("Error delete doc:", error);
            alert("Gagal menghapus kontak.");
        }
    }
};

// === UI Rendering ===
function renderTable() {
    const search = searchInput.value.toLowerCase();
    const status = filterStatus.value;

    // Update sort icons
    document.querySelectorAll('th.sortable').forEach(th => {
        th.classList.remove('sort-asc', 'sort-desc');
        if (th.dataset.sort === currentSortColumn) {
            th.classList.add(currentSortDirection === 'asc' ? 'sort-asc' : 'sort-desc');
        }
    });
    
    // Sort Data
    let sortedData = [...contactsData].sort((a, b) => {
        let valA = a[currentSortColumn];
        let valB = b[currentSortColumn];

        if (currentSortColumn === 'createdAt' || currentSortColumn === 'updatedAt') {
            valA = valA?.toMillis() || 0;
            valB = valB?.toMillis() || 0;
        }

        if (valA === undefined) valA = '';
        if (valB === undefined) valB = '';

        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();

        if (valA < valB) return currentSortDirection === 'asc' ? -1 : 1;
        if (valA > valB) return currentSortDirection === 'asc' ? 1 : -1;
        return 0;
    });
    
    // Filter & Search
    let filteredData = sortedData.filter(c => {
        const matchSearch = c.nama.toLowerCase().includes(search) || c.nohp.includes(search);
        const matchStatus = status === 'semua' || c.statusKirim === status;
        return matchSearch && matchStatus;
    });
    
    tableBody.innerHTML = "";
    
    if (filteredData.length === 0) {
        emptyState.classList.remove("hidden");
    } else {
        emptyState.classList.add("hidden");
        filteredData.forEach(c => {
            const tr = document.createElement("tr");
            
            // Badge Status Kirim
            let badgeKirim = `<span class="badge badge-belum">Belum</span>`;
            if (c.statusKirim === 'sudah') {
                badgeKirim = `<span class="badge badge-sudah">Sudah</span>`;
            }
            
            // Dropdown Status Kehadiran
            let selectClass = c.statusHadir === 'belum' ? 'select-belum' : 
                             (c.statusHadir === 'hadir' ? 'select-hadir' : 'select-tidak');
            
            tr.innerHTML = `
                <td><strong>${c.nama}</strong></td>
                <td>${c.nohp}</td>
                <td>${badgeKirim}</td>
                <td>
                    <select class="table-select ${selectClass}" onchange="updateStatusHadir('${c.id}', this.value)">
                        <option value="belum" ${c.statusHadir === 'belum' ? 'selected' : ''}>Belum Konfirmasi</option>
                        <option value="hadir" ${c.statusHadir === 'hadir' ? 'selected' : ''}>Hadir</option>
                        <option value="tidak" ${c.statusHadir === 'tidak' ? 'selected' : ''}>Tidak Hadir</option>
                    </select>
                </td>
                <td style="text-align: center;">${c.jumlahOrang ? c.jumlahOrang : '-'}</td>
                <td class="no-print">
                    <div style="display:flex; gap:8px;">
                        <button class="btn btn-success" onclick="sendWA('${c.id}', '${c.nohp}', '${c.nama.replace(/'/g, "\\'")}')">
                            Kirim WA
                        </button>
                        <button class="btn btn-danger" onclick="deleteContact('${c.id}', '${c.nama.replace(/'/g, "\\'")}')">
                            Hapus
                        </button>
                    </div>
                </td>
            `;
            tableBody.appendChild(tr);
        });
    }
}

function updateStats() {
    const total = contactsData.length;
    let sent = 0, attend = 0, absent = 0;
    
    contactsData.forEach(c => {
        if (c.statusKirim === 'sudah') sent++;
        if (c.statusHadir === 'hadir') attend++;
        if (c.statusHadir === 'tidak') absent++;
    });
    
    statTotal.textContent = total;
    statSent.textContent = sent;
    statAttend.textContent = attend;
    statAbsent.textContent = absent;
    
    const percentage = total === 0 ? 0 : Math.round((sent / total) * 100);
    progressBar.style.width = `${percentage}%`;
    progressText.textContent = `${percentage}% terkirim`;
}

function exportCSV() {
    if (contactsData.length === 0) return alert("Tidak ada data untuk diexport.");
    
    let csvContent = "data:text/csv;charset=utf-8,";
    // Header
    csvContent += "Nama,No HP,Status Kirim,Status Kehadiran,Jumlah Orang\n";
    
    // Rows
    contactsData.forEach(c => {
        const row = `"${c.nama}","${c.nohp}","${c.statusKirim}","${c.statusHadir}","${c.jumlahOrang || 0}"`;
        csvContent += row + "\n";
    });
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Data_Kontak_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Start app
init();
