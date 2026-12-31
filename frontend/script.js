
const API_URL = "https://internship-api-a2ao.onrender.com/api/internships";
let currentPage = 1;
let totalPages = 1;
let editingId = null;

const internshipList = document.getElementById("internshipList");
const modal = document.getElementById("modal");
const form = document.getElementById("internshipForm");

// Fetch internships
async function loadInternships() {
    try {
        internshipList.innerHTML = "<p>Loading internships...</p>";

        const response = await fetch(
            `${API_URL}?page=${currentPage}&limit=6`
        );

        if (!response.ok) throw new Error("Failed to load internships");

        const result = await response.json();

        totalPages = Math.max(1, Math.ceil(result.total / 6));

        displayInternships(result.data);

        document.getElementById("pageInfo").textContent =
            `Page ${currentPage} of ${totalPages}`;

        document.getElementById("prevBtn").disabled = currentPage === 1;
        document.getElementById("nextBtn").disabled = currentPage >= totalPages;

    } catch (error) {
        internshipList.innerHTML =
            "<p>Unable to load internships. Check whether the backend is running.</p>";
        console.error(error);
    }
}

// Display internship cards
function displayInternships(internships) {
    const search = document.getElementById("searchInput").value.toLowerCase();
    const domain = document.getElementById("domainFilter").value.toLowerCase();

    const filtered = internships.filter(item => {
        const matchesSearch =
            item.company.toLowerCase().includes(search) ||
            item.role.toLowerCase().includes(search);

        const matchesDomain =
            !domain || item.domain.toLowerCase() === domain;

        return matchesSearch && matchesDomain;
    });

    if (filtered.length === 0) {
        internshipList.innerHTML = "<p>No internships found.</p>";
        return;
    }

    internshipList.innerHTML = filtered.map(item => `
        <div class="card">
            <h3>${escapeHTML(item.role)}</h3>
            <p class="company">${escapeHTML(item.company)}</p>
            <p>Domain: ${escapeHTML(item.domain)}</p>
            <p>Duration: ${escapeHTML(item.duration)}</p>
            <p>Mode: ${escapeHTML(item.mode)}</p>
            <p>Location: ${escapeHTML(item.location)}</p>

            <div class="card-actions">
                <button onclick="editInternship(${item.id})">Edit</button>
                <button class="delete-btn"
                    onclick="deleteInternship(${item.id})">Delete</button>
            </div>
        </div>
    `).join("");
}

// Prevent HTML injection
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// Open add form
document.getElementById("addBtn").addEventListener("click", () => {
    editingId = null;
    form.reset();
    document.getElementById("formTitle").textContent = "Add Internship";
    document.getElementById("saveBtn").textContent = "Save Internship";
    modal.classList.remove("hidden");
});

// Close form
document.getElementById("closeBtn").addEventListener("click", () => {
    modal.classList.add("hidden");
});

// Add or update internship
form.addEventListener("submit", async event => {
    event.preventDefault();

    const internship = {
        company: document.getElementById("company").value.trim(),
        role: document.getElementById("role").value.trim(),
        domain: document.getElementById("domain").value.trim(),
        duration: document.getElementById("duration").value.trim(),
        mode: document.getElementById("mode").value,
        location: document.getElementById("location").value.trim()
    };

    const url = editingId
        ? `${API_URL}/${editingId}`
        : API_URL;

    const method = editingId ? "PUT" : "POST";

    try {
        const response = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(internship)
        });

        const result = await response.json();

        if (!response.ok) throw new Error(result.message);

        alert(result.message);
        modal.classList.add("hidden");
        form.reset();
        currentPage = 1;
        loadInternships();

    } catch (error) {
        alert(error.message || "Unable to save internship");
    }
});

// Edit internship
async function editInternship(id) {
    try {
        const response = await fetch(`${API_URL}/${id}`);
        if (!response.ok) throw new Error("Internship not found");

        const item = await response.json();

        editingId = id;

        document.getElementById("company").value = item.company;
        document.getElementById("role").value = item.role;
        document.getElementById("domain").value = item.domain;
        document.getElementById("duration").value = item.duration;
        document.getElementById("mode").value = item.mode;
        document.getElementById("location").value = item.location;

        document.getElementById("formTitle").textContent = "Edit Internship";
        document.getElementById("saveBtn").textContent = "Update Internship";

        modal.classList.remove("hidden");

    } catch (error) {
        alert(error.message);
    }
}

// Delete internship
async function deleteInternship(id) {
    if (!confirm("Are you sure you want to delete this internship?")) return;

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "DELETE"
        });

        const result = await response.json();

        if (!response.ok) throw new Error(result.message);

        alert(result.message);
        loadInternships();

    } catch (error) {
        alert(error.message);
    }
}

// Search
document.getElementById("searchInput").addEventListener("input", () => {
    currentPage = 1;
    loadInternships();
});

// Domain filter
document.getElementById("domainFilter").addEventListener("change", () => {
    currentPage = 1;
    loadInternships();
});

// Pagination
document.getElementById("prevBtn").addEventListener("click", () => {
    if (currentPage > 1) {
        currentPage--;
        loadInternships();
    }
});

document.getElementById("nextBtn").addEventListener("click", () => {
    if (currentPage < totalPages) {
        currentPage++;
        loadInternships();
    }
});

// Initial loading
loadInternships();
