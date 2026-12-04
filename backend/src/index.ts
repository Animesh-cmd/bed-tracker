import express, { type NextFunction, type Request, type Response } from "express"
import pg from "pg"
import { STATUS } from "./status.js";
import { uuidFormat } from "./uuidFormat.js";
import type { httpError } from "./errorClass.js";
const app = express();

app.use(express.json());

const pool = new pg.Pool({
    host: "localhost",
    port: 5433,
    user: "bedtracker",
    password: "devpassword",
    database: "bedtracker",
    connectionTimeoutMillis: 3000
});

async function main() {
    try {
        const result = await pool.query("SELECT NOW() AS current_time");

        console.log("database connected successfully.");
        console.log("Database time:", result.rows[0].current_time);
    } catch (error: unknown) {
        console.error("Database connection/query failed: ");

        if(error instanceof Error)
            console.error(error.message);
        else
            console.error("Unknown error:", error);

        process.exitCode = 1;
    }
}

main();

app.get("/health", function (_req, res, next){
    res.status(200).json({
        "status": "All good!"
    });
});

app.post("/wards", async function (req, res, next) {
    const { name } = req.body;
    if(typeof name !== "string" || name.trim() === "") return res.status(400).json({
        error: "Name is required"
    });
    
    const wardExist = await pool.query(
        "SELECT id from wards WHERE name = $1", [name]
    );
    
    if(wardExist.rows.length > 0) return res.status(409).json({
        error: `${name} of id : ${wardExist.rows[0].id} already exists.`
    })

    const {rows} = await pool.query(
        "INSERT INTO wards (name) VALUES ($1) RETURNING *",
        [name]
    );

    return res.status(201).json(rows[0]);

});

app.get("/wards", async function (_req, res, next) {
    const { rows } = await pool.query(
        "SELECT * FROM wards ORDER BY name"
    );

    res.json(rows);
});

app.post("/wards/:wardId/beds", async function (req, res, next) {
    const { label } = req.body;
    const { wardId } = req.params;

    if(!label) return res.status(400).json({
        error: "label is required"
    });

    const labelExistAlready = await pool.query(
        "SELECT * FROM beds WHERE label = $1", [label]
    );

    if(labelExistAlready.rows.length > 0)
        return res.status(409).json({
            error: `${label} already exists`
        });

    if (!uuidFormat.test(wardId)){
        return res.status(400).json({
        error: 'Invalid ward id'
      });
    }

    const { rows } = await pool.query(
        "INSERT INTO beds (ward_id, label) VALUES ($1, $2) RETURNING *",
        [wardId, label]
    );

    res.status(201).json(rows[0]);
});

app.get("/wards/:wardId/beds", async function (req, res, next) {
    const { wardId } = req.params;

    if (!uuidFormat.test(wardId)){
        return res.status(400).json({
        error: 'Invalid ward id'
      });
    }

    const wardExist = await pool.query(
        "SELECT name from wards WHERE id = $1",
        [wardId]
    );
    
    if (wardExist.rows.length === 0){
        return res.status(404).json({
        error: 'Ward with current id does not exists'
      });
    }

    const { rows } = await pool.query(
        "SELECT * FROM beds WHERE ward_id = $1 ORDER by label",
        [wardId]
    );

    return res.status(200).json(rows);
});

app.patch("/beds/:id/status", async function(req, res, next) {
    const { status, updatedBy} = req.body;
    const bedId = req.params.id;
    
    if (!uuidFormat.test(bedId)){
        return res.status(400).json({
        error: 'Invalid input syntax bed id'
      });
    }

    if(!STATUS.includes(status))
        return res.status(400).json({
            error: `status must be one of ${STATUS}`
        });

    const { rows } = await pool.query(
        `UPDATE beds
        SET status = $1, updated_by = $2, updated_at = NOW(), version = version + 1
        WHERE id = $3
        RETURNING *`,
        [status, updatedBy ?? null, bedId]
    );

    if(rows.length == 0) 
        return res.status(404).json({
            error: "Bed doesn't exists."
        });

    return res.status(200).json(rows[0]);
});

app.use((err: httpError, _req: Request, res: Response, _next: NextFunction) => {
    res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || 'Internal Server Error'
    });
});

app.listen(3000, function() {
    console.log("Server running on port 3000");
});