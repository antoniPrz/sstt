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

describe('Clients CRUD', () => {
    let clientId;

    it('POST /api/clients — creates a client', async () => {
        const res = await request(app)
            .post('/api/clients')
            .send({
                name: 'Juan Pérez',
                phone: '+54 9 11 1234-5678',
                email: 'juan@example.com',
                company: 'Taller Sur',
                address: 'Av. Rivadavia 1234, CABA',
                notes: 'Cliente frecuente',
            })
            .expect(201);

        expect(res.body).toHaveProperty('id');
        expect(res.body.name).toBe('Juan Pérez');
        expect(res.body.phone).toBe('+54 9 11 1234-5678');
        expect(res.body.email).toBe('juan@example.com');
        expect(res.body.company).toBe('Taller Sur');
        expect(res.body.address).toBe('Av. Rivadavia 1234, CABA');
        clientId = res.body.id;
    });

    it('POST /api/clients — requires name', async () => {
        await request(app)
            .post('/api/clients')
            .send({ phone: '123' })
            .expect(400);
    });

    it('GET /api/clients — lists clients', async () => {
        const res = await request(app)
            .get('/api/clients')
            .expect(200);

        expect(Array.isArray(res.body)).toBe(true);
        expect(res.body.length).toBeGreaterThanOrEqual(1);
        expect(res.body.some(c => c.id === clientId)).toBe(true);
    });

    it('GET /api/clients?search= — filters clients', async () => {
        const res = await request(app)
            .get('/api/clients?search=Juan')
            .expect(200);

        expect(res.body.length).toBe(1);
        expect(res.body[0].name).toBe('Juan Pérez');

        const res2 = await request(app)
            .get('/api/clients?search=nonexistent')
            .expect(200);

        expect(res2.body.length).toBe(0);
    });

    it('GET /api/clients/:id — gets client with repairs list', async () => {
        const res = await request(app)
            .get(`/api/clients/${clientId}`)
            .expect(200);

        expect(res.body.name).toBe('Juan Pérez');
        expect(Array.isArray(res.body.repairs)).toBe(true);
    });

    it('GET /api/clients/:id — returns 404 for non-existent', async () => {
        await request(app)
            .get('/api/clients/non-existent-id')
            .expect(404);
    });

    it('PUT /api/clients/:id — updates a client', async () => {
        const res = await request(app)
            .put(`/api/clients/${clientId}`)
            .send({
                name: 'Juan Manuel Pérez',
                phone: '+54 9 11 9999-0000',
                email: 'juanm@example.com',
                company: 'Taller Norte',
                address: 'Av. Corrientes 5678',
                notes: 'Actualizado',
            })
            .expect(200);

        expect(res.body.name).toBe('Juan Manuel Pérez');
        expect(res.body.phone).toBe('+54 9 11 9999-0000');
        expect(res.body.company).toBe('Taller Norte');
    });

    it('PUT /api/clients/:id — requires name', async () => {
        await request(app)
            .put(`/api/clients/${clientId}`)
            .send({ name: '', phone: '123' })
            .expect(400);
    });

    it('DELETE /api/clients/:id — deletes a client', async () => {
        await request(app)
            .delete(`/api/clients/${clientId}`)
            .expect(200);

        await request(app)
            .get(`/api/clients/${clientId}`)
            .expect(404);
    });
});
