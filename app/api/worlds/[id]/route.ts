/**
 * World CRUD over Prisma (optional server storage).
 *
 *   GET    /api/worlds/:id   -> WorldDoc
 *   PUT    /api/worlds/:id   -> create or replace (body: WorldDoc)
 *   DELETE /api/worlds/:id   -> remove
 *
 * Returns 503 when DATABASE_URL is not configured — the app itself never
 * depends on these endpoints (it is local-first).
 */
import { NextResponse } from 'next/server';
import { WorldDocSchema } from '@/lib/schemas/entities';
import { checkIntegrity } from '@/lib/persistence/integrity';

export const dynamic = 'force-dynamic';

type Ctx = { params: { id: string } };

async function prisma() {
  if (!process.env.DATABASE_URL) return null;
  const g = globalThis as unknown as { __prisma?: unknown };
  if (!g.__prisma) {
    const { PrismaClient } = await import('@prisma/client');
    g.__prisma = new PrismaClient();
  }
  return g.__prisma as import('@prisma/client').PrismaClient;
}

const notConfigured = () =>
  NextResponse.json({ error: 'Server storage is not configured (set DATABASE_URL).' }, { status: 503 });

export async function GET(_req: Request, { params }: Ctx) {
  const db = await prisma();
  if (!db) return notConfigured();
  const world = await db.world.findUnique({ where: { id: params.id } });
  if (!world) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(world.doc);
}

export async function PUT(req: Request, { params }: Ctx) {
  const db = await prisma();
  if (!db) return notConfigured();
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = WorldDocSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid world', issues: parsed.error.issues }, { status: 422 });
  if (parsed.data.id !== params.id) return NextResponse.json({ error: 'id mismatch' }, { status: 400 });
  const { doc } = checkIntegrity(parsed.data);
  if (!doc) return NextResponse.json({ error: 'Integrity check failed' }, { status: 422 });

  await db.$transaction([
    db.relation.deleteMany({ where: { worldId: doc.id } }),
    db.entity.deleteMany({ where: { worldId: doc.id } }),
    db.world.upsert({
      where: { id: doc.id },
      create: { id: doc.id, name: doc.name, description: doc.description, doc },
      update: { name: doc.name, description: doc.description, doc },
    }),
    db.entity.createMany({
      data: doc.nodes.map((n) => ({
        id: n.id,
        worldId: doc.id,
        type: n.data.type,
        name: n.data.name,
        data: n.data,
        x: n.position.x,
        y: n.position.y,
      })),
    }),
    db.relation.createMany({
      data: doc.edges.map((e) => ({
        id: e.id,
        worldId: doc.id,
        sourceId: e.source,
        targetId: e.target,
        relationType: e.data.relationType,
        label: e.data.label,
      })),
    }),
  ]);
  return NextResponse.json(doc);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const db = await prisma();
  if (!db) return notConfigured();
  await db.world.deleteMany({ where: { id: params.id } });
  return new NextResponse(null, { status: 204 });
}
