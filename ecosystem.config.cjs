module.exports = {
  apps: [
    {
      name: 'tropikvizion',
      script: 'server.mjs',
      cwd: '/home/user/webapp',
      watch: false,
      instances: 1,
      exec_mode: 'fork',
      env: { NODE_ENV: 'production', PORT: 3000 },
    },
  ],
}
