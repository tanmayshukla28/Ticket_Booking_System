import { pool } from '../../config/database';
import { hashPassword, comparePassword } from '../../utils/password.util';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/jwt.util';
import { ApiError } from '../../utils/apiError';
import { RegisterInput, LoginInput } from './auth.schema';

export const authService = {
  async register(input: RegisterInput) {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [input.email]);
    if (existing.rows.length > 0) {
      throw new ApiError(409, 'A user with this email already exists');
    }
    const passwordHash = await hashPassword(input.password);
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at`,
      [input.name, input.email, passwordHash, input.role]
    );
    const user = result.rows[0];
    const payload = { userId: user.id, role: user.role, email: user.email };
    return {
      user,
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    };
  },

  async login(input: LoginInput) {
    const result = await pool.query(
      'SELECT id, name, email, password_hash, role FROM users WHERE email = $1',
      [input.email]
    );
    if (result.rows.length === 0) throw new ApiError(401, 'Invalid email or password');
    const user = result.rows[0];
    const valid = await comparePassword(input.password, user.password_hash);
    if (!valid) throw new ApiError(401, 'Invalid email or password');

    const payload = { userId: user.id, role: user.role, email: user.email };
    return {
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    };
  },

  async refresh(refreshToken: string) {
    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw new ApiError(401, 'Invalid or expired refresh token');
    }
    const accessToken = signAccessToken(payload);
    return { accessToken };
  },

  async me(userId: string) {
    const result = await pool.query('SELECT id, name, email, role, created_at FROM users WHERE id = $1', [userId]);
    if (result.rows.length === 0) throw new ApiError(404, 'User not found');
    return result.rows[0];
  },
};
