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

describe('Equipment CRUD', () => {
    let equipmentId;
    let clientId;

    // First create a client to link equipment to
    it('setup: create a client', async () => {
        const res = await request(app)
            .post('/api/clients')
            .send({ name: 'Test Client for Equipment' })
            .expect(201);
        clientId = res.body.id;
    });

    it('POST /api/equipment — creates equipment', async () => {
        const res = await request(app)
            .post('/api/equipment')
            .send({
                client_id: clientId,
                type: 'laptop',
                brand: 'Apple',
                model: 'MacBook Pro 2017',
                serial_number: 'C02TEST456',
                board_number: '820-00239',
                notes: 'Tiene golpe en esquina',
            })
            .expect(201);

        expect(res.body).toHaveProperty('id');
        expect(res.body.brand).toBe('Apple');
        expect(res.body.model).toBe('MacBook Pro 2017');
        expect(res.body.type).toBe('laptop');
        expect(res.body.serial_number).toBe('C02TEST456');
        expect(res.body.board_number).toBe('820-00239');
        expect(res.body.client_id).toBe(clientId);
        expect(res.body.client_name).toBe('Test Client for Equipment');
        equipmentId = res.body.id;
    });

    it('POST /api/equipment — requires brand or model', async () => {
        await request(app)
            .post('/api/equipment')
            .send({ type: 'laptop' })
            .expect(400);
    });

    it('POST /api/equipment — without client', async () => {
        const res = await request(app)
            .post('/api/equipment')
            .send({ brand: 'Samsung', model: 'Galaxy S24' })
            .expect(201);

        expect(res.body.client_id).toBeNull();
        expect(res.body.type).toBe('other'); // default type
    });

    it('GET /api/equipment — lists all', async () => {
        const res = await request(app)
            .get('/api/equipment')
            .expect(200);

        expect(Array.isArray(res.body)).toBe(true);
        expect(res.body.length).toBeGreaterThanOrEqual(2);
    });

    it('GET /api/equipment?search= — filters', async () => {
        const res = await request(app)
            .get('/api/equipment?search=MacBook')
            .expect(200);

        expect(res.body.length).toBe(1);
        expect(res.body[0].model).toBe('MacBook Pro 2017');
    });

    it('GET /api/equipment?client_id= — filters by client', async () => {
        const res = await request(app)
            .get(`/api/equipment?client_id=${clientId}`)
            .expect(200);

        expect(res.body.length).toBe(1);
        expect(res.body[0].client_id).toBe(clientId);
    });

    it('GET /api/equipment/:id — gets equipment with client name', async () => {
        const res = await request(app)
            .get(`/api/equipment/${equipmentId}`)
            .expect(200);

        expect(res.body.brand).toBe('Apple');
        expect(res.body.client_name).toBe('Test Client for Equipment');
    });

    it('GET /api/equipment/:id — returns 404 for non-existent', async () => {
        await request(app)
            .get('/api/equipment/non-existent-id')
            .expect(404);
    });

    it('PUT /api/equipment/:id — updates equipment', async () => {
        const res = await request(app)
            .put(`/api/equipment/${equipmentId}`)
            .send({
                client_id: clientId,
                type: 'laptop',
                brand: 'Apple',
                model: 'MacBook Pro 2019',
                serial_number: 'C02UPDATED',
                board_number: '820-01700',
                notes: 'Actualizado',
            })
            .expect(200);

        expect(res.body.model).toBe('MacBook Pro 2019');
        expect(res.body.board_number).toBe('820-01700');
    });

    it('DELETE /api/equipment/:id — deletes equipment', async () => {
        await request(app)
            .delete(`/api/equipment/${equipmentId}`)
            .expect(200);

        await request(app)
            .get(`/api/equipment/${equipmentId}`)
            .expect(404);
    });
});
