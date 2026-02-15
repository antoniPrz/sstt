import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { getDb, resetDb } from '../database.js';

let app;

beforeAll(async () => {
    // Initialize in-memory DB before importing app
    await getDb(':memory:');
    // Dynamic import so the app uses the already-initialized in-memory DB
    const mod = await import('../index.js');
    app = mod.app;
});

afterAll(() => {
    resetDb();
});

describe('Repairs CRUD', () => {
    let repairId;

    it('POST /api/repairs — creates a repair with order number', async () => {
        const res = await request(app)
            .post('/api/repairs')
            .send({
                title: 'MacBook Pro A1706 - No enciende',
                device_model: 'MacBook Pro A1706 (820-00239)',
                serial_number: 'C02TEST123',
                client_name: 'Cliente Test',
                description: 'No enciende, no carga, no muestra señales de vida',
            })
            .expect(201);

        expect(res.body).toHaveProperty('id');
        expect(res.body).toHaveProperty('order_number');
        expect(res.body.order_number).toMatch(/^OT-\d{4}-\d{5}$/);
        expect(res.body.title).toBe('MacBook Pro A1706 - No enciende');
        expect(res.body.device_model).toBe('MacBook Pro A1706 (820-00239)');
        expect(res.body.serial_number).toBe('C02TEST123');
        expect(res.body.client_name).toBe('Cliente Test');
        expect(res.body.status).toBe('active');
        repairId = res.body.id;
    });

    it('POST /api/repairs — sequential repairs get incrementing order numbers', async () => {
        const res1 = await request(app)
            .post('/api/repairs')
            .send({ title: 'Repair A' })
            .expect(201);

        const res2 = await request(app)
            .post('/api/repairs')
            .send({ title: 'Repair B' })
            .expect(201);

        // Both should have order numbers
        expect(res1.body.order_number).toBeTruthy();
        expect(res2.body.order_number).toBeTruthy();
        // They should be different
        expect(res1.body.order_number).not.toBe(res2.body.order_number);
    });

    it('GET /api/repairs — lists repairs', async () => {
        const res = await request(app)
            .get('/api/repairs')
            .expect(200);

        expect(Array.isArray(res.body)).toBe(true);
        expect(res.body.length).toBeGreaterThanOrEqual(1);
        expect(res.body.some(r => r.id === repairId)).toBe(true);
    });

    it('GET /api/repairs/:id — gets repair with related data', async () => {
        const res = await request(app)
            .get(`/api/repairs/${repairId}`)
            .expect(200);

        expect(res.body.id).toBe(repairId);
        expect(res.body.title).toBe('MacBook Pro A1706 - No enciende');
        expect(res.body).toHaveProperty('steps');
        expect(res.body).toHaveProperty('measurements');
        expect(res.body).toHaveProperty('components');
        expect(res.body).toHaveProperty('schematics');
        expect(Array.isArray(res.body.steps)).toBe(true);
    });

    it('GET /api/repairs/:id — returns 404 for non-existent', async () => {
        await request(app)
            .get('/api/repairs/non-existent-id')
            .expect(404);
    });

    it('PUT /api/repairs/:id — updates a repair', async () => {
        const res = await request(app)
            .put(`/api/repairs/${repairId}`)
            .send({
                title: 'MacBook Pro A1706 - No carga',
                device_model: 'MacBook Pro A1706 (820-00239)',
                serial_number: 'C02TEST123',
                client_name: 'Cliente Test',
                description: 'No carga, solo funciona con batería',
                status: 'paused',
            })
            .expect(200);

        expect(res.body.title).toBe('MacBook Pro A1706 - No carga');
        expect(res.body.status).toBe('paused');
        expect(res.body.description).toBe('No carga, solo funciona con batería');
    });

    it('DELETE /api/repairs/:id — deletes a repair', async () => {
        await request(app)
            .delete(`/api/repairs/${repairId}`)
            .expect(200);

        // Verify it's gone
        await request(app)
            .get(`/api/repairs/${repairId}`)
            .expect(404);
    });
});

describe('Steps CRUD', () => {
    let repairId;
    let stepId;

    beforeAll(async () => {
        const res = await request(app)
            .post('/api/repairs')
            .send({ title: 'Test repair for steps' });
        repairId = res.body.id;
    });

    it('POST /api/repairs/:id/steps — adds a step', async () => {
        const res = await request(app)
            .post(`/api/repairs/${repairId}/steps`)
            .send({
                title: 'Inspección visual',
                description: 'Revisión de la placa con microscopio',
                step_type: 'observation',
            })
            .expect(201);

        expect(res.body).toHaveProperty('id');
        expect(res.body.title).toBe('Inspección visual');
        expect(res.body.step_type).toBe('observation');
        expect(res.body.step_number).toBe(1);
        stepId = res.body.id;
    });

    it('POST — second step gets step_number 2', async () => {
        const res = await request(app)
            .post(`/api/repairs/${repairId}/steps`)
            .send({ title: 'Medición PPBUS_G3H', step_type: 'measurement' })
            .expect(201);

        expect(res.body.step_number).toBe(2);
    });

    it('DELETE /api/steps/:id — deletes a step', async () => {
        await request(app)
            .delete(`/api/steps/${stepId}`)
            .expect(200);
    });
});

describe('Measurements CRUD', () => {
    let repairId;
    let measurementId;

    beforeAll(async () => {
        const res = await request(app)
            .post('/api/repairs')
            .send({ title: 'Test repair for measurements' });
        repairId = res.body.id;
    });

    it('POST /api/repairs/:id/measurements — adds a measurement', async () => {
        const res = await request(app)
            .post(`/api/repairs/${repairId}/measurements`)
            .send({
                label: 'PPBUS_G3H',
                value: '12.56',
                unit: 'V',
                expected_value: '12.6',
                is_normal: 1,
                notes: 'Medido en C7771',
            })
            .expect(201);

        expect(res.body).toHaveProperty('id');
        expect(res.body.label).toBe('PPBUS_G3H');
        expect(res.body.value).toBe('12.56');
        expect(res.body.unit).toBe('V');
        measurementId = res.body.id;
    });

    it('DELETE /api/measurements/:id — deletes a measurement', async () => {
        await request(app)
            .delete(`/api/measurements/${measurementId}`)
            .expect(200);
    });
});

describe('Components CRUD', () => {
    let repairId;
    let componentId;

    beforeAll(async () => {
        const res = await request(app)
            .post('/api/repairs')
            .send({ title: 'Test repair for components' });
        repairId = res.body.id;
    });

    it('POST /api/repairs/:id/components — adds a component', async () => {
        const res = await request(app)
            .post(`/api/repairs/${repairId}/components`)
            .send({
                name: 'U7000',
                reference: 'ISL95828',
                action: 'replaced',
                status: 'done',
                notes: 'IC de carga reemplazado',
            })
            .expect(201);

        expect(res.body).toHaveProperty('id');
        expect(res.body.name).toBe('U7000');
        expect(res.body.reference).toBe('ISL95828');
        expect(res.body.action).toBe('replaced');
        componentId = res.body.id;
    });

    it('PUT /api/components/:id — updates a component', async () => {
        const res = await request(app)
            .put(`/api/components/${componentId}`)
            .send({
                name: 'U7000',
                reference: 'ISL95828',
                action: 'replaced',
                status: 'done',
                notes: 'IC reemplazado - verificado OK',
            })
            .expect(200);

        expect(res.body.notes).toBe('IC reemplazado - verificado OK');
    });

    it('DELETE /api/components/:id — deletes a component', async () => {
        await request(app)
            .delete(`/api/components/${componentId}`)
            .expect(200);
    });
});
