
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const dns = require("node:dns");
const { Pool } = require("pg");

const app = express();

app.use(cors());
app.use(express.json());

// ===================================
// DNS configuration for Neon database
// ===================================

dns.setServers(["8.8.8.8", "8.8.4.4"]);

const originalLookup = dns.lookup;
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
    throw new Error("DATABASE_URL is missing from .env");
}

const neonHost = new URL(databaseUrl).hostname;

dns.lookup = function (hostname, options, callback) {
    if (typeof options === "function") {
        callback = options;
        options = {};
    }

    if (hostname !== neonHost) {
        return originalLookup.call(
            dns,
            hostname,
            options,
            callback
        );
    }

    dns.resolve4(hostname, (error, addresses) => {
        if (error) {
            return callback(error);
        }

        if (options && options.all) {
            return callback(
                null,
                addresses.map(address => ({
                    address,
                    family: 4
                }))
            );
        }

        callback(null, addresses[0], 4);
    });
};

// ===================================
// PostgreSQL connection
// ===================================

const pool = new Pool({
    connectionString: databaseUrl,
    ssl: {
        rejectUnauthorized: false
    }
});

// ===================================
// Create internship table
// ===================================

async function initializeDatabase() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS internships (
            id SERIAL PRIMARY KEY,
            company VARCHAR(150) NOT NULL,
            role VARCHAR(150) NOT NULL,
            domain VARCHAR(100) NOT NULL,
            duration VARCHAR(50) NOT NULL,
            mode VARCHAR(50) NOT NULL,
            location VARCHAR(100) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    console.log("Database connected and table ready");
}

// ===================================
// Home route
// ===================================

app.get("/", (req, res) => {
    res.json({
        message: "Internship REST API is running"
    });
});

// ===================================
// GET: All internships with pagination
// ===================================

app.get("/api/internships", async (req, res) => {
    try {
        const page = Math.max(
            1,
            parseInt(req.query.page) || 1
        );

        const limit = Math.min(
            50,
            Math.max(1, parseInt(req.query.limit) || 6)
        );

        const offset = (page - 1) * limit;

        const result = await pool.query(
            `SELECT * FROM internships
             ORDER BY id DESC
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        );

        const count = await pool.query(
            "SELECT COUNT(*) FROM internships"
        );

        res.json({
            page,
            limit,
            total: Number(count.rows[0].count),
            data: result.rows
        });

    } catch (error) {
        console.error("Fetch error:", error.message);

        res.status(500).json({
            message: "Unable to fetch internships"
        });
    }
});

// ===================================
// GET: Internship by ID
// ===================================

app.get("/api/internships/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                message: "Invalid internship ID"
            });
        }

        const result = await pool.query(
            "SELECT * FROM internships WHERE id = $1",
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Internship not found"
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error("Fetch by ID error:", error.message);

        res.status(500).json({
            message: "Unable to fetch internship"
        });
    }
});

// ===================================
// POST: Create internship
// ===================================

app.post("/api/internships", async (req, res) => {
    try {
        const {
            company,
            role,
            domain,
            duration,
            mode,
            location
        } = req.body;

        const fields = {
            company,
            role,
            domain,
            duration,
            mode,
            location
        };

        for (const [key, value] of Object.entries(fields)) {
            if (typeof value !== "string" || !value.trim()) {
                return res.status(400).json({
                    message: `${key} is required and must be text`
                });
            }
        }

        const result = await pool.query(
            `INSERT INTO internships
            (company, role, domain, duration, mode, location)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *`,
            [
                company.trim(),
                role.trim(),
                domain.trim(),
                duration.trim(),
                mode.trim(),
                location.trim()
            ]
        );

        res.status(201).json({
            message: "Internship created successfully",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Create error:", error.message);

        res.status(500).json({
            message: "Unable to create internship"
        });
    }
});

// ===================================
// PUT: Update internship
// ===================================

app.put("/api/internships/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                message: "Invalid internship ID"
            });
        }

        const {
            company,
            role,
            domain,
            duration,
            mode,
            location
        } = req.body;

        const fields = {
            company,
            role,
            domain,
            duration,
            mode,
            location
        };

        for (const [key, value] of Object.entries(fields)) {
            if (typeof value !== "string" || !value.trim()) {
                return res.status(400).json({
                    message: `${key} is required and must be text`
                });
            }
        }

        const result = await pool.query(
            `UPDATE internships
             SET company=$1,
                 role=$2,
                 domain=$3,
                 duration=$4,
                 mode=$5,
                 location=$6
             WHERE id=$7
             RETURNING *`,
            [
                company.trim(),
                role.trim(),
                domain.trim(),
                duration.trim(),
                mode.trim(),
                location.trim(),
                id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Internship not found"
            });
        }

        res.json({
            message: "Internship updated successfully",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Update error:", error.message);

        res.status(500).json({
            message: "Unable to update internship"
        });
    }
});

// ===================================
// DELETE: Delete internship
// ===================================

app.delete("/api/internships/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                message: "Invalid internship ID"
            });
        }

        const result = await pool.query(
            "DELETE FROM internships WHERE id=$1 RETURNING *",
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Internship not found"
            });
        }

        res.json({
            message: "Internship deleted successfully"
        });

    } catch (error) {
        console.error("Delete error:", error.message);

        res.status(500).json({
            message: "Unable to delete internship"
        });
    }
});

// ===================================
// Start server
// ===================================

const PORT = process.env.PORT || 5000;

initializeDatabase()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch((error) => {
        console.error(
            "Database initialization failed:",
            error.message
        );

        process.exit(1);
    });
