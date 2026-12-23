import express, {} from "express";
import pg from "pg";
import { STATUS } from "./status.js";
import { uuidFormat } from "./uuidFormat.js";
import dotenv from 'dotenv';
dotenv.config();
const pool = new pg.Pool({
    host: "localhost",
    port: process.env.PORT ? Number(process.env.PORT) : undefined,
    user: "bedtracker",
    password: process.env.DATABASE_PASSWORD,
    database: "bedtracker",
    connectionTimeoutMillis: 3000
});
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
    req.body = req.body || {};
    next();
});
async function main() {
    try {
        const result = await pool.query("SELECT NOW()");
        console.log("database connected successfully.");
        console.log("Database time:", result.rows[0]);
    }
    catch (error) {
        console.error("Database connection/query failed: ");
        process.exitCode = 1;
        return;
    }
}
main();
app.get("/health", function (_req, res) {
    res.status(200).json({
        success: true,
        message: "All good!"
    });
});
app.post("/wards", async function (req, res) {
    const { name } = req.body;
    const formattedName = name.trim().toUpperCase();
    if (typeof formattedName !== "string" || formattedName === "")
        return res.status(400).json({
            success: false,
            message: "Name is required"
        });
    const wardExist = await pool.query("SELECT id from wards WHERE name = $1", [formattedName]);
    if (wardExist.rows.length > 0)
        return res.status(409).json({
            success: false,
            message: `${formattedName} of id : ${wardExist.rows[0].id} already exists.`
        });
    const { rows } = await pool.query("INSERT INTO wards (name) VALUES ($1) RETURNING *", [formattedName]);
    return res.status(201).json(rows[0]);
});
app.get("/wards", async function (_req, res) {
    const { rows } = await pool.query("SELECT * FROM wards ORDER BY name");
    res.json(rows);
});
app.post("/wards/:wardId/beds", async function (req, res) {
    const { label } = req.body;
    const { wardId } = req.params;
    if (!label)
        return res.status(400).json({
            success: false,
            message: "label is required"
        });
    if (!uuidFormat.test(wardId))
        return res.status(400).json({
            success: false,
            message: 'Invalid ward id'
        });
    const wardExist = await pool.query("SELECT * FROM wards WHERE id = $1", [wardId]);
    if (wardExist.rows.length === 0)
        return res.status(400).json({
            success: false,
            message: "Ward doesn't exists"
        });
    const labelExistAlready = await pool.query("SELECT $1 FROM beds WHERE ward_id = $2", [label, wardId]);
    if (labelExistAlready.rows.length > 0)
        return res.status(409).json({
            success: false,
            message: `${label} already exists`
        });
    const { rows } = await pool.query("INSERT INTO beds (ward_id, label) VALUES ($1, $2) RETURNING *", [wardId, label]);
    res.status(201).json(rows[0]);
});
app.get("/wards/:wardId/beds", async function (req, res) {
    const { wardId } = req.params;
    if (!uuidFormat.test(wardId))
        return res.status(400).json({
            success: false,
            message: 'Invalid ward id'
        });
    const wardExist = await pool.query("SELECT name from wards WHERE id = $1", [wardId]);
    if (wardExist.rows.length === 0)
        return res.status(404).json({
            success: false,
            message: 'Ward with current id does not exists'
        });
    const { rows } = await pool.query("SELECT * FROM beds WHERE ward_id = $1 ORDER by label", [wardId]);
    return res.status(200).json(rows);
});
app.patch("/beds/:id/status", async function (req, res) {
    const { status, updatedBy } = req.body;
    const bedId = req.params.id;
    if (!uuidFormat.test(bedId))
        return res.status(400).json({
            success: false,
            message: 'Invalid input syntax bed id'
        });
    if (!STATUS.includes(status))
        return res.status(400).json({
            success: false,
            error: `status must be one of ${STATUS}`
        });
    const { rows } = await pool.query(`UPDATE beds
        SET status = $1, updated_by = $2, updated_at = NOW(), version = version + 1
        WHERE id = $3
        RETURNING *`, [status, updatedBy ?? null, bedId]);
    if (rows.length === 0)
        return res.status(404).json({
            success: false,
            message: "Bed doesn't exists."
        });
    return res.status(200).json(rows[0]);
});
// app.use((err: httpError, _req: Request, res: Response, _next: NextFunction) => {
//     console.error(err);
//     const statusCodesMap : Record<string, {status: number, message: string}>  = {
//         '22P02': {
//             status: 400,
//             message: 'invalid_input_syntax'
//         },
//         '23000': {
//             status: 400,
//             message: 'integrity_constraint_violation'
//         },
//         '23001': {
//             status: 400,
//             message: 'restrict_violation'
//         },
//         '23502': {
//             status: 400,
//             message: 'not_null_violation'
//         },
//         '23503': {
//             status: 400,
//             message: 'foreign_key_violation'
//         },
//         '23505': {
//             status: 409,
//             message: 'unique_violation'
//         },
//         '23514': {
//             status: 400,
//             message: 'check_violation'
//         },
//         '23P01': {
//             status: 400,
//             message: "unique_violation"
//         },
//         'ECONNREFUSED': {
//             status: 503,
//             message: "database isn't connected"
//         },
//     };
//     const statusCode = statusCodesMap[err.code] ?? {
//         status: 500,
//         message: "Internal Server Error"
//     }
//     res.status(statusCode.status).json({
//         success: false,
//         message: statusCode.message
//     });
//});
app.listen(3000, function () {
    console.log("Server running on port 3000");
});
//# sourceMappingURL=index.js.map