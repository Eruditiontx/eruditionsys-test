<p align="center">
  <a href="https://odoo.eruditionsys.com/test/en">
    <img width="20%" src="https://raw.githubusercontent.com/Eruditiontx/eruditionsys-test/refs/heads/main/frontend/public/favicon/icon-192.png" alt="EruditionSys TCMS" />
    <h1 align="center">EruditionSys TCMS</h1>
  </a>
</p>
</br>
<p align="center">
  <a href="https://github.com/Eruditiontx/eruditionsys-test/blob/main/LICENSE">
    <img src="https://img.shields.io/github/license/Eruditiontx/eruditionsys-test" alt="License">
  </a>
  <a href="https://github.com/Eruditiontx/eruditionsys-test/releases">
    <img src="https://img.shields.io/github/v/release/Eruditiontx/eruditionsys-test" alt="Release">
  </a>
</p>

EruditionSys TCMS is an open source test case management system. The application is free and designed for self-hosted use. It can be used in environments with strict security requirements. For more information, please visit the demo site and docs.

[🧪Demo](https://odoo.eruditionsys.com/test)

[📘Docs](https://eruditiontx.github.io/eruditionsys-test/docs)

## Getting Started

```bash
git clone https://github.com/Eruditiontx/eruditionsys-test.git
```

and start containers with the following command.

```bash
cd eruditionsys-test
docker-compose up --build
```

You can access the app at `http://localhost:8000`

If port 8000 is already in use, choose another host port with `HOST_PORT` and set `FRONTEND_ORIGIN` to match:

```bash
HOST_PORT=8080 FRONTEND_ORIGIN=http://localhost:8080 docker-compose up --build
```

Run the Docker E2E tests with the same `HOST_PORT` (for example `HOST_PORT=8080 npm run e2e:docker`).

The container port is published on `127.0.0.1` only. Set `HOST_BIND=0.0.0.0` to expose it on every interface.

### Serving under a sub-path behind a reverse proxy

To serve the app at `https://example.com/test/` instead of the root, put these in a `.env` file next to `docker-compose.yaml` and rebuild (`BASE_PATH` is fixed at build time):

```bash
BASE_PATH=/test
API_PATH=/test/api
FRONTEND_ORIGIN=https://example.com
SECRET_KEY=<output of: openssl rand -hex 32>
```

The reverse proxy must forward `/test` and `/test/...` to the container without stripping the prefix, and must not redirect `/test` to `/test/`. With OIDC, register the redirect URI as `https://example.com/test/api/users/oidc/callback`.

### Updating a running deployment

Pages and the API are compiled into the image, so `docker restart` does not pick up code changes. Rebuild, then recreate the container:

```bash
docker-compose build
docker-compose down
docker-compose up -d
```

The `down` step is needed with docker-compose 1.29: without it, `up -d` stops the old container and then fails with `KeyError: 'ContainerConfig'`, leaving the app offline. `down` removes only the container. The database volume (`db-data`), attachments and avatars are kept, and pending migrations run when the new container starts. Do not pass `-v`, which deletes the database volume.

To back up the database first:

```bash
docker cp eruditionsys-test_unittcms_1:/app/backend/database/database.sqlite ./database-backup.sqlite
```

[Looking for a non-Docker way?](https://eruditiontx.github.io/eruditionsys-test/docs/getstarted/from-source)

## Why EruditionSys TCMS

There are many test case management tools available in the market, which can be categorized into proprietary and open-source solutions.

Proprietary tools often come with modern, user-friendly interfaces but tend to be cloud-based, which may raise security concerns for some organizations. While some of them do offer on-premises options, these tend to be significantly more expensive.

There are also open-source tools, but many feature older user interfaces that involve frequent full page reloads, which can hinder usability.

With these challenges in mind, I set out to develop a modern, user-friendly, open-source test case management tool that anyone can use for free in a secure, self-hosted environment.

## Features

### Project-Based

Manage test cases and test runs on a project-by-project basis. Our dashboard provides an at-a-glance view of the types of test cases and their progress for each project. This allows you to monitor project status in real-time and manage efficiently.

![Project-Based](./frontend/public/top/light/project.png)

<hr />

### Test case management

Create folders within projects and define test cases with ease using our modern and intuitive UI. Attaching files enables detailed explanations of test cases, making it easy to share information across the entire team.

![Test Case Management](./frontend/public/top/light/case.png)

<hr />

### Test run management

Defined test cases can be reused multiple times in test runs, enabling efficient test cycles. Additionally, you can visually monitor the status of test runs and projects.

![Test Run Management](./frontend/public/top/light/run.png)

<hr />

### Project member management

Support team development by adding or removing members from projects. You can assign roles and set permissions for each member in detail. We provide three main roles: 'Manager' who manages the entire project, 'Developer' who designs the tests, and 'Reporter' who executes the tests.

![Member Management](./frontend/public/top/light/member.png)

## Supported Languages

EruditionSys TCMS currently supports the following languages:

- German (de)
- English (en)
- Portuguese (pt-BR)
- Chinese (zh-CN)
- Japanese (ja)

If you would like to add support for another language, feel free to submit a pull request. For reference, you can see how Portuguese was added in [PR #260](https://github.com/kimatata/unittcms/pull/260).
