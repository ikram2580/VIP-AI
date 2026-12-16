# DKWIN Portal & Admin

## GitHub Pages Preview Setup
1. Push this repository to GitHub (`main` or `master` branch).
2. In your GitHub repository, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` workflow builds `dist/` with relative asset paths (`./`) and publishes the live site automatically.
4. For Admin **Sign in with Google** on GitHub Pages, add your GitHub Pages domain (`<username>.github.io`) under **Firebase Console → Authentication → Settings → Authorized domains**.
5. User view: `/` (or `./DKWIN-user.html`) · Admin view: `/admin` or `#/admin` (or `./DKWIN-admin.html`).
