# TODO — social-network

Учебный SRE-проект: twitter-подобная соцсеть на NestJS, React, PostgreSQL, RabbitMQ и Kubernetes. Цель — показать полный цикл: продукт, контейнеры, кластер, GitOps, CI/CD, наблюдаемость, алерты, бэкапы и ранбуки.

## Принятые решения

- Хостинга нет. Целевая топология описывается как одноузловой VPS с k3s. Фактически всё разворачивается локально: VM или основная машина. Публичного домена и внешнего DNS нет.
- S3: MinIO в кластере для dev. Для production — overlay с внешним S3 (endpoint, bucket, ключи через kustomize-патч и секреты).
- Kubernetes: Helm для упаковки приложений и сторонних чартов, Kustomize для overlay-паттерна. Свои сервисы — umbrella Helm chart, окружения — `base` и `overlays/dev|prod` с патчами.
- GitOps: ArgoCD. Деплой из Git, пайплайн только собирает и пушит образы. ArgoCD синхронизирует Kustomize-overlays, сторонние компоненты ставит Helm-чартами.
- Registry: GitLab Container Registry. Если GitLab без registry — локальный `registry:2`.
- Auth: собственный JWT на RS256. Access-токен короткий, refresh-токен с ротацией. Права — через permissions и RBAC-таблицы, не через хардкод ролей. Токены, сессии и RBAC живут в отдельном `auth-service`, identity и пароли — в `users-service`.
- Realtime и WebSocket — вне базового объёма, возможное продолжение.
- TLS: локальный CA через cert-manager или mkcert. Доступ по именам через `/etc/hosts`.
- GitLab: репозиторий на gitlab.com или локальный GitLab плюс локальный runner с docker executor.

## M0. База репозитория

- [x] Монорепо на pnpm workspaces и Turborepo: `apps/*`, `packages/*`.
- [x] Общий пакет `@social-network/contracts`: очереди, RPC-паттерны, типы запросов и ответов.
- [x] Разделение compose на `infra`, `backend`, `frontend` и общие сети. `backend` — internal.
- [x] Multi-stage `Dockerfile.nest`: pruner, installer, production, migrator, runner. Runner работает от non-root.
- [x] `Dockerfile.vite`: сборка Vite и раздача через `nginx-unprivileged`.
- [x] nginx: SPA fallback, кэш ассетов, прокси `/api` на api-gateway.
- [x] PostgreSQL на каждый сервис, Prisma-схемы и миграции.
- [x] RabbitMQ RPC: durable-очереди, ping и readiness в auth/users/posts.
- [x] api-gateway: `/health/services`, `/health/ready`, проверка БД через сервисы.
- [x] `.env.example` и разнесение переменных по compose-файлам.
- [x] Graceful shutdown в Nest-сервисах.
- [x] `docs/ru` и `docs/en`: структура монорепо и схемы БД на двух языках, ссылки из README.
- [x] `docs/ru/architecture.md` и `docs/en/architecture.md`: C4 L1–L2, mermaid-диаграммы, границы сервисов и потоков.
- [x] ADR: шаблон, индекс и первые решения — монорепо, RPC через RabbitMQ, Prisma на сервис, контракты, gateway, Helm/Kustomize, JWT.
- [x] Усилить качество кода: commitlint, conventional commits, husky и lint-staged. oxlint и prettier enforced.
- [x] Конфигурация через `@nestjs/config` и zod-схемы вместо прямого `process.env`.
- [x] Структурные JSON-логи (pino) во всех Nest-сервисах.
- [x] HTTP health-эндпоинты для users/posts через `@nestjs/terminus` под liveness и readiness Kubernetes.
- [x] Unit-тесты в сервисах и проверки контрактов в `packages/contracts`.
- [x] Makefile или turbo-таски: `make dev`, `make test`, `make migrate`, `make up`.

DoD: свежий клон поднимается одной командой, любой сервис отвечает на health-проверки.

## M1. Продуктовый MVP

- [x] Auth: регистрация и логин в users-service, argon2id, JWT access (15 минут) и refresh (7 дней) с ротацией. Токены выпускает auth-service.
- [x] Хранение refresh-токенов и denylist в Redis. Инвалидация при logout и смене пароля.
- [x] RBAC: таблицы roles, permissions, role_permissions, user_roles, сид системных ролей, permissions в JWT.
- [x] JWT guard в api-gateway, PermissionsGuard, единый формат ошибок.
- [x] Кросс-сервисная идентичность: `@social-network/auth`, RS256, `AuthPrincipal`/`AuthContext` в RPC, проверка по публичному ключу без общего секрета.
- [x] Вынести auth в отдельный `auth-service`: токены, сессии и RBAC. users-service остаётся владельцем identity и паролей. Решение и компромиссы — ADR 0009.
- [x] posts-service: проверять права через `auth.checkPermission` там, где нет HTTP-контекста и claims из gateway.
- [x] API управления ролями и permissions в auth-service, аудит изменений.
- [x] users: профиль GET/PATCH, follow/unfollow, счётчики подписчиков, списки подписчиков и подписок, поиск по username, смена email и username.
- [x] users: приватность учётной записи — настройки видимости полей профиля и даты рождения, приватный аккаунт, скрытие подписок.
- [x] users: сверка денормализованных счётчиков с `follows`, `pg_trgm` для поиска. Алиасы старых username не реализуются: старое имя освобождается, identity — по ID.
- [x] posts: создание, редактирование, удаление, лента (свои и подписки), cursor-пагинация.
- [x] Like/unlike идемпотентно. Счётчики лайков обновляются через outbox и события, а не синхронно.
- [x] api-gateway: REST-эндпоинты, валидация DTO, OpenAPI/Swagger, rate limiting на Redis, CORS.
- [x] RPC-политики: таймауты, retry, circuit breaker, понятные ошибки при недоступном сервисе.
- [x] web: регистрация и логин, лента, композер поста, профиль, подписки, лайки, обработка ошибок.
- [ ] e2e на Testcontainers: регистрация → пост → лайк → лента.

DoD: пользователь регистрируется, подписывается, пишет пост и видит ленту. Всё работает в compose.

## M2. Медиа и S3

- [ ] MinIO в dev, внешний S3 в prod через overlay. Один интерфейс, конфиг из env.
- [ ] Presigned URL на загрузку, ограничения по размеру и MIME, проверка сигнатуры файла.
- [ ] Отдельный воркер: ресайз и тумбнейлы, ретраи, dead-letter очередь.
- [ ] Политики бакета, lifecycle, разделение public и private.
- [ ] Загрузка аватаров и картинок к постам из web напрямую в S3.
- [ ] Тесты на отказ S3: таймаут, 403, битый файл.

DoD: файлы не проходят через Node-процесс, загрузка идёт напрямую в S3, старые объекты чистятся по lifecycle.

## M3. DevOps: контейнеры, Kubernetes и CI

- [ ] Production Dockerfile: distroless или slim-образ, non-root, tini, корректный graceful shutdown.
- [ ] Базовый GitLab CI: lint, typecheck, unit, build. Пока без деплоя.
- [ ] `.gitlab-ci.yml` как DAG: validate → test → build → scan → package → deploy.
- [ ] Сборка образов через BuildKit с registry cache. Теги по SHA и semver.
- [ ] Сканирование: SAST, secret detection, dependency scanning, Trivy, SBOM.
- [ ] Helm umbrella-чарт с общими шаблонами и values на каждый сервис: Deployment, Service, Ingress, HPA, PDB, ServiceMonitor.
- [ ] Kustomize: `base` с `helmCharts` для umbrella-чарта и `overlays/dev|prod` с патчами.
- [ ] Overlays задают реплики, ресурсы, ingress-хосты, image-теги и S3-endpoint. Helm values остаются минимальными.
- [ ] Kustomize `images` для тегов, CI обновляет тег в overlay коммитом.
- [ ] Локальный кластер: kind или k3d для быстрых прогонов, k3s в VM как «прод».
- [ ] Локальный registry и imagePullSecret, если GitLab Registry недоступен.
- [ ] ingress-nginx, cert-manager с локальным CA, имена через `/etc/hosts`.
- [ ] Секреты: External Secrets + Vault/SOPS. Секретов в values нет.
- [ ] PostgreSQL через CloudNativePG: реплика, бэкапы в S3, PITR.
- [ ] RabbitMQ operator: quorum queues, политики, лимиты.
- [ ] Redis: operator или StatefulSet с persistence.
- [ ] HPA, PDB, requests/limits, topology spread.
- [ ] NetworkPolicy default-deny, минимальные RBAC и ServiceAccount.
- [ ] Миграции отдельным Job с ArgoCD PreSync hook. Helm-хуки не используются, Kustomize их не рендерит.
- [ ] Валидация манифестов: `kustomize build`, kubeconform, kube-linter, PodSecurity restricted.

DoD: `kustomize build` и `kubectl apply -k` поднимают весь стек в чистом кластере, приложение доступно по HTTPS, поды переживают убийство одного узла, пайплайн собирает и публикует образы.

## M4. Архитектура доставки: GitOps и релизы

- [ ] ArgoCD: app-of-apps, sync waves, автосинк dev, ручное подтверждение prod. Приложения указывают на `infra/kustomize/overlays/*`, сторонние чарты — на Helm-репозитории.
- [ ] ArgoCD с `kustomize.buildOptions: --enable-helm` для инфляции чартов в `base`.
- [ ] Окружения: review app на MR (опционально), dev, prod.
- [ ] Прод-пайплайн: миграции → деплой → smoke-тесты → авто-роллбэк при неудачном rollout.
- [ ] Релизный процесс: теги, changelog, версионирование.
- [ ] Метрики DORA: lead time, deploy frequency, MTTR, change failure rate.

DoD: MR проходит все стадии и попадает в dev автоматически. В prod — только через approve, откат одной кнопкой.

## M5. Observability и SLO

- [ ] OpenTelemetry SDK во всех сервисах: трейсы, метрики, логи. OTel Collector как gateway.
- [ ] kube-prometheus-stack, ServiceMonitor для каждого сервиса.
- [ ] Метрики приложения: длительность HTTP/RPC, ошибки, размер очередей, пул соединений.
- [ ] Бизнес-метрики: регистрации, посты, лайки, активные пользователи.
- [ ] Grafana: дашборды cluster, namespace, per-service RED, RabbitMQ, Postgres, бизнес, SLO.
- [ ] Loki + Alloy, связка логов с `trace_id`.
- [ ] Tempo и exemplars из метрик в трейсы.
- [ ] Алерты: error rate, latency, насыщение, CrashLoopBackOff, pending pods, диск, истечение сертификата, упавший бэкап, рост очереди, коннекты к БД, burn rate по SLO.
- [ ] Каждый алерт содержит severity, `runbook_url` и маршрут в Telegram.
- [ ] Blackbox exporter и синтетический сценарий: логин → пост → лента.
- [ ] SLO-документ: availability 99.5%, p95 latency < 300 мс, политика error budget.

DoD: по любому алерту за 5 минут понятно, что сломалось и куда смотреть. Дашборды отвечают на «как дела у сервиса» без ssh.

## M6. Надёжность, бэкапы, безопасность

- [ ] Шаблон ранбука и ранбук на каждый алерт: симптом, диагностика, действие, эскалация, откат.
- [ ] Процесс инцидентов: severity-матрица, роли, коммуникация, blameless postmortem.
- [ ] Учения по восстановлению: рестор Postgres из бэкапа, проверка RTO/RPO, Velero для состояния кластера.
- [ ] Нагрузочные тесты k6: baseline, профиль нагрузки, тюнинг HPA, документ по ёмкости.
- [ ] Chaos-эксперименты: kill pod, задержка сети, падение реплики БД, переполнение очереди. Chaos Mesh.
- [ ] Game day с записанным разбором.
- [ ] Безопасность: cosign, проверка подписей в admission, Renovate, ротация секретов.
- [ ] OWASP-проверки: rate limit, brute force, IDOR, SSRF на медиа, загрузка файлов.
- [ ] Cost-обзор: requests/limits, дашборд стоимости, права на ресурсы.

DoD: есть доказательства восстановления после сбоя, а не только конфиги бэкапов. Ранбуки проверены на практике.

## M7. Документация и портфолио

- [ ] README: архитектура, скриншоты, quickstart, ссылки на демо-материалы.
- [ ] `docs/`: runbooks с индексом, SLO, ADR, DR-план, security, on-call.
- [ ] Демо-стенд с сид-данными и ограничением записи.
- [ ] Короткое демо-видео или gif основных сценариев.
- [ ] Разбор проекта: решения, компромиссы, что сломалось и как чинилось.

DoD: человек без контекста за 10 минут понимает, что построено, и может это запустить.

## Порядок работ

| Этап | Результат                            | Размер |
| ---- | ------------------------------------ | ------ |
| M0   | Рабочая база и dev-окружение         | S      |
| M1   | Демонстрируемый продукт              | L      |
| M2   | S3 и медиа                           | M      |
| M3   | Приложение в Kubernetes и CI         | L      |
| M4   | GitOps, окружения и релизы           | M      |
| M5   | Метрики, логи, трейсы, алерты, SLO   | L      |
| M6   | Ранбуки, бэкапы, chaos, безопасность | L      |
| M7   | Документация и демо                  | M      |

M2 можно отложить и стартовать M3 сразу после M1. Для SRE-портфолио M3–M6 дают больше, чем полнота продукта. M6 без M5 бессмысленна, порядок не менять.
