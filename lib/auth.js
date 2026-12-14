import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { database } from './mongo.js';

const cookieName = 'oneqr_session';
const lifetime = 14 * 86400;
const digest = value => createHash('sha256').update(value).digest('hex');
const failure = { error: true };

export function accountAuth(jar, connect = database) {
  const current = () => jar.get(cookieName)?.value;
  let userPromise;

  async function lookup() {
    const token = current();
    if (!token) return { data: { user: null } };
    const db = await connect();
    const [user = null] = await db.collection('sessions').aggregate([
      { $match: { _id: digest(token), expires: { $gt: new Date() } } },
      { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'account' } },
      { $unwind: '$account' },
      { $match: { 'account.deleted_at': null } },
      { $project: { _id: 0, id: '$account.id', email: '$account.email' } },
    ]).toArray();
    return { data: { user } };
  }

  async function authenticate(intent, email, password) {
    email = email.trim().toLowerCase();
    if (!['signup','login'].includes(intent) || email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) return failure;
    const db = await connect();
    const users = db.collection('users');
    const attempts = await db.collection('auth_limits').findOneAndUpdate(
      { _id: digest(email) + ':' + Math.floor(Date.now() / 600000) },
      { $inc: { count: 1 }, $setOnInsert: { expires: new Date(Date.now() + 600000) } },
      { upsert: true, returnDocument: 'after' },
    );
    if (attempts.count > 15) return failure;
    let id;
    if (intent === 'signup') {
      id = randomUUID();
      // Prehash new passwords so bcrypt's 72-byte limit cannot truncate them.
      const passwordHash = await bcrypt.hash(digest(password), 12);
      try {
        await users.insertOne({ _id: id, id, email, passwordHash, passwordScheme: 'sha256-bcrypt',
          created_at: new Date().toISOString() });
      } catch (error) {
        if (error.code === 11000) return failure;
        throw error;
      }
    } else {
      const user = await users.findOne({ email, deleted_at: null });
      const input = user?.passwordScheme === 'sha256-bcrypt' ? digest(password) : password;
      if (!user) {
        await bcrypt.hash(input, 12);
        return failure;
      }
      if (!await bcrypt.compare(input, user.passwordHash)) return failure;
      id = user.id;
    }
    const token = randomBytes(32).toString('hex');
    const sessions = db.collection('sessions');
    await sessions.insertOne({ _id: digest(token), userId: id, expires: new Date(Date.now() + lifetime * 1000) });
    if (current()) await sessions.deleteOne({ _id: digest(current()) });
    jar.set(cookieName, token, { path: '/', httpOnly: true, sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production', maxAge: lifetime });
    userPromise = undefined;
    return { error: null };
  }

  async function signOut() {
    if (current()) await (await connect()).collection('sessions').deleteOne({ _id: digest(current()) });
    jar.delete(cookieName);
    userPromise = undefined;
    return { error: null };
  }

  return { getUser: () => userPromise ??= lookup(), authenticate, signOut };
}
