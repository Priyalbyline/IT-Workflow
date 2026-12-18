import '../config/env.js';
import bcrypt from 'bcryptjs';
import pool from '../config/database.js';

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    if (!input.isTTY || typeof input.setRawMode !== 'function') {
      reject(new Error('Run this command in an interactive terminal.'));
      return;
    }

    let value = '';
    const cleanup = () => {
      input.removeListener('data', onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write('\n');
    };
    const onData = (chunk) => {
      for (const character of chunk.toString('utf8')) {
        if (character === '\u0003') {
          cleanup();
          reject(new Error('Password setup cancelled.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          cleanup();
          resolve(value);
          return;
        }
        if (character === '\u007f' || character === '\b') {
          value = value.slice(0, -1);
        } else {
          value += character;
        }
      }
    };

    process.stdout.write(prompt);
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email) {
    throw new Error('Usage: npm run create-admin -- admin@example.com');
  }

  let password = '';
  while (password.length < 12) {
    password = await readHidden('New admin password (12+ characters): ');
    if (password.length < 12) {
      console.error('Choose a password with at least 12 characters.');
    }
  }

  let confirmation = '';
  while (password !== confirmation) {
    confirmation = await readHidden('Confirm password: ');
    if (password !== confirmation) {
      console.error('Passwords do not match. Please confirm again.');
    }
  }

  const [roles] = await pool.execute(
    "SELECT role_id FROM roles WHERE UPPER(role_name) = 'ADMIN' LIMIT 1"
  );
  if (roles.length === 0) {
    throw new Error('No ADMIN role exists in the roles table.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await pool.execute(
    `INSERT INTO users (role_id, first_name, email, password_hash, status)
     VALUES (?, 'Admin', ?, ?, 'active')
     ON DUPLICATE KEY UPDATE
       role_id = VALUES(role_id),
       password_hash = VALUES(password_hash),
       status = 'active'`,
    [roles[0].role_id, email, passwordHash]
  );

  console.log(`Admin login is ready for ${email}.`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
