module.exports = {
  apps: [
    {
      name: 'tropikvizion',
      script: 'npx',
      args: '--yes serve dist -l 3000 --no-clipboard',
      cwd: '/home/user/webapp',
      watch: false,
      instances: 1,
      exec_mode: 'fork',
      env: { NODE_ENV: 'production', PORT: 3000 },
    },
  ],
}
