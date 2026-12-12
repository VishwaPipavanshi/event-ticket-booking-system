# Git Workflow

## Branches

- `main` is the stable production branch.
- `develop` is the integration branch.
- `feat/<feature-name>` contains new features.
- `fix/<bug-name>` contains bug fixes.
- `hotfix/<bug-name>` contains urgent production fixes.

Do not commit directly to `main` or `develop`. Create a topic branch from the
latest `develop` branch and open a pull request back to `develop`.

## Feature Development

1. Synchronize `develop` from `origin/develop`.
2. Create `feat/<feature-name>` from `develop`.
3. Make focused commits with clear, descriptive messages.
4. Run the relevant backend and frontend checks.
5. Push only the topic branch.
6. Open a pull request with `develop` as the base.

Bug fixes use `fix/<bug-name>`. Urgent fixes for production use
`hotfix/<bug-name>` and require explicit review before merging.

## Pull Requests

Pull requests should:

- target `develop` for normal features and fixes
- target `main` only for approved release or hotfix work
- contain a concise description and test evidence
- pass the relevant GitHub Actions workflows
- avoid generated output, dependencies, credentials, and `.env` files

Do not force-push shared branches. Do not merge pull requests automatically
without approval.

## Release and Deployment

The `cd-deploy.yml` workflow contains disabled staging and production stages.
Staging is associated with `develop`; production is associated with `main`.
Deployment remains disabled until repository variables, GitHub Environments,
hosting providers, deployment commands, and provider-specific secrets are
configured manually.