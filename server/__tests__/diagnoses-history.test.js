import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../../server/index.js';
import { getDb, resetDb } from '../../server/database.js';

beforeAll(async () => {
    await getDb(':memory:');
});

afterAll(() => {
    resetDb();
});

describe('Diagnoses CRUD', () => {
    let repairId;
    let diagnosisId;

    it('setup: create a repair', async () => {
        const res = await request(app)
            .post('/api/repairs')
            .send({ title: 'Test Repair for Diagnoses' })
            .expect(201);
        repairId = res.body.id;
    });

    it('POST /api/repairs/:repairId/diagnoses — creates diagnosis', async () => {
        const res = await request(app)
            .post(`/api/repairs/${repairId}/diagnoses`)
            .send({
                title: 'Circuito de carga',
                type: 'diagnostic',
                involves_repair: false,
            })
            .expect(201);

        expect(res.body).toHaveProperty('id');
        expect(res.body.title).toBe('Circuito de carga');
        expect(res.body.diagnosis_number).toBe(1);
        expect(res.body.type).toBe('diagnostic');
        expect(res.body.status).toBe('in_progress');
        diagnosisId = res.body.id;
    });

    it('POST — auto-increments diagnosis_number', async () => {
        const res = await request(app)
            .post(`/api/repairs/${repairId}/diagnoses`)
            .send({ title: 'Backlight' })
            .expect(201);

        expect(res.body.diagnosis_number).toBe(2);
    });

    it('POST — requires title', async () => {
        await request(app)
            .post(`/api/repairs/${repairId}/diagnoses`)
            .send({ type: 'diagnostic' })
            .expect(400);
    });

    it('GET /api/repairs/:repairId/diagnoses — lists diagnoses', async () => {
        const res = await request(app)
            .get(`/api/repairs/${repairId}/diagnoses`)
            .expect(200);

        expect(Array.isArray(res.body)).toBe(true);
        expect(res.body.length).toBe(2);
        expect(res.body[0].diagnosis_number).toBe(1);
        expect(res.body[1].diagnosis_number).toBe(2);
    });

    it('PUT /api/diagnoses/:id — updates diagnosis', async () => {
        const res = await request(app)
            .put(`/api/diagnoses/${diagnosisId}`)
            .send({
                title: 'Circuito de carga USB-C',
                type: 'diagnostic',
                involves_repair: true,
                conclusion: 'ISL95828 defectuoso',
                status: 'completed',
            })
            .expect(200);

        expect(res.body.title).toBe('Circuito de carga USB-C');
        expect(res.body.conclusion).toBe('ISL95828 defectuoso');
        expect(res.body.status).toBe('completed');
        expect(res.body.involves_repair).toBe(1);
    });

    it('DELETE /api/diagnoses/:id — deletes diagnosis', async () => {
        // Delete the second one
        const diagnoses = await request(app)
            .get(`/api/repairs/${repairId}/diagnoses`)
            .expect(200);

        const secondId = diagnoses.body[1].id;
        await request(app).delete(`/api/diagnoses/${secondId}`).expect(200);

        const remaining = await request(app)
            .get(`/api/repairs/${repairId}/diagnoses`)
            .expect(200);

        expect(remaining.body.length).toBe(1);
    });
});

describe('Status History', () => {
    let repairId;

    it('setup: create a repair', async () => {
        const res = await request(app)
            .post('/api/repairs')
            .send({ title: 'Test Repair for Status History' })
            .expect(201);
        repairId = res.body.id;
    });

    it('PUT /api/repairs/:id — auto-logs status change', async () => {
        // Change status from 'active' to 'completed'
        await request(app)
            .put(`/api/repairs/${repairId}`)
            .send({
                title: 'Test Repair for Status History',
                status: 'completed',
            })
            .expect(200);

        // Check that status_history was auto-logged
        const res = await request(app)
            .get(`/api/repairs/${repairId}/status-history`)
            .expect(200);

        expect(Array.isArray(res.body)).toBe(true);
        expect(res.body.length).toBe(1);
        expect(res.body[0].from_status).toBe('active');
        expect(res.body[0].to_status).toBe('completed');
    });

    it('PUT — does NOT log when status unchanged', async () => {
        // Same status again
        await request(app)
            .put(`/api/repairs/${repairId}`)
            .send({
                title: 'Test Repair Updated Title',
                status: 'completed',
            })
            .expect(200);

        const res = await request(app)
            .get(`/api/repairs/${repairId}/status-history`)
            .expect(200);

        // Still only 1 entry
        expect(res.body.length).toBe(1);
    });

    it('POST /api/repairs/:repairId/status-history — manual log', async () => {
        const res = await request(app)
            .post(`/api/repairs/${repairId}/status-history`)
            .send({
                from_status: 'completed',
                to_status: 'active',
                notes: 'Reabierta por reincidencia',
            })
            .expect(201);

        expect(res.body.to_status).toBe('active');
        expect(res.body.notes).toBe('Reabierta por reincidencia');
    });

    it('POST — requires to_status', async () => {
        await request(app)
            .post(`/api/repairs/${repairId}/status-history`)
            .send({ notes: 'missing to_status' })
            .expect(400);
    });

    it('GET — returns full timeline', async () => {
        const res = await request(app)
            .get(`/api/repairs/${repairId}/status-history`)
            .expect(200);

        expect(res.body.length).toBe(2); // 1 auto + 1 manual
        expect(res.body[0].from_status).toBe('active');
        expect(res.body[0].to_status).toBe('completed');
        expect(res.body[1].from_status).toBe('completed');
        expect(res.body[1].to_status).toBe('active');
    });
});
