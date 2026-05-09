function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret && String(secret).trim()) return String(secret);

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const err = new Error('Missing JWT_SECRET');
    err.statusCode = 500;
    throw err;
  }

  // Dev fallback so local registration/login works without extra setup.
  return 'dev-jwt-secret-change-me';
}

module.exports = { getJwtSecret };
