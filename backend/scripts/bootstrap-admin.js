import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { Role } from '../dist/generated/prisma/enums.js';
import { PrismaPg } from '@prisma/adapter-pg';
import * as argon2 from 'argon2';

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('ERROR: DATABASE_URL no está configurada.');
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString: DATABASE_URL });
const prisma = new PrismaClient({ adapter });

/** @returns {Promise<string>} */
async function askHidden(question) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error(
      'Se necesita una terminal interactiva para introducir la contraseña de forma segura.',
    );
  }

  stdout.write(question);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');

  return new Promise((resolve, reject) => {
    let value = '';

    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
    };

    const onData = (key) => {
      if (key === '\u0003') {
        cleanup();
        reject(new Error('Operación cancelada.'));
        return;
      }

      if (key === '\r' || key === '\n') {
        cleanup();
        stdout.write('\n');
        resolve(value);
        return;
      }

      if (key === '\u007f' || key === '\b') {
        value = value.slice(0, -1);
        return;
      }

      if (key >= ' ') {
        value += key;
      }
    };

    stdin.on('data', onData);
  });
}

async function main() {
  const rl = createInterface({ input: stdin, output: stdout });

  try {
    console.log('\n=== Bootstrap del primer administrador ===\n');

    const nombre = (await rl.question('Nombre: ')).trim();
    const email = (await rl.question('Correo electrónico: '))
      .trim()
      .toLowerCase();

    rl.close();

    if (!nombre || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Nombre o correo electrónico inválido.');
    }

    const password = await askHidden('Contraseña (mínimo 12 caracteres): ');
    const confirmation = await askHidden('Confirma la contraseña: ');

    if (password.length < 12) {
      throw new Error('La contraseña debe tener al menos 12 caracteres.');
    }

    if (password !== confirmation) {
      throw new Error('Las contraseñas no coinciden.');
    }

    const passwordHash = await argon2.hash(password);

    const administrador = await prisma.$transaction(async (tx) => {
      // Evita que dos ejecuciones simultáneas creen el administrador inicial.
      await tx.$queryRaw`
        SELECT 1 AS locked
        FROM (SELECT pg_advisory_xact_lock(739251846)) AS lock
      `;

      const existentes = await tx.usuario.count({
        where: { rol: Role.ADMIN },
      });

      if (existentes > 0) {
        throw new Error(
          'Ya existe al menos un administrador. No se creó ningún usuario.',
        );
      }

      return tx.usuario.create({
        data: {
          nombre,
          email,
          passwordHash,
          rol: Role.ADMIN,
          activo: true,
        },
        select: {
          id: true,
          nombre: true,
          email: true,
          rol: true,
          activo: true,
          createdAt: true,
        },
      });
    });

    console.log('\nAdministrador creado correctamente:');
    console.log(administrador);
  } finally {
    if (!rl.closed) rl.close();
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('\nNo fue posible crear el administrador:');
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
