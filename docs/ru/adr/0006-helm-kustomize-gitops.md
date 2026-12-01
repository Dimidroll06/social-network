# 0006. Helm, Kustomize и ArgoCD для деплоя

**Язык:** Русский · [English](../../en/adr/0006-helm-kustomize-gitops.md)

- **Статус:** accepted
- **Дата:** 2026-12-01
- **Контекст:** [Архитектура](../architecture.md), [Структура монорепо](../monorepo.md)

## Контекст и проблема

Приложения должны разворачиваться в k3s локально и на одном VPS. Окружения dev и prod отличаются репликами, ресурсами, хостами, тегами образов и S3-endpoint. Нужен GitOps-подход без ручных `kubectl apply` и без копирования манифестов.

## Рассматриваемые варианты

1. Чистый Helm с values на окружение. Шаблоны переиспользуются, но отличия окружений смешиваются с шаблонами, а values разрастаются.
2. Чистый Kustomize. Прозрачные патчи, но нет шаблонов Deployment/Service/Ingress, много копирования.
3. Helm для упаковки и Kustomize для окружений. Helm описывает общее, Kustomize — отличия.
4. Flux вместо ArgoCD. Работоспособно, но ArgoCD даёт удобный UI и app-of-apps для учебного портфолио.

## Решение

Umbrella Helm-чарт `infra/helm/social-network` с общими шаблонами и values на сервис. Kustomize `base` инфлирует чарт через `helmCharts`, overlays `dev` и `prod` задают реплики, ресурсы, хосты, теги и S3. ArgoCD использует app-of-apps и ApplicationSet, собирает overlays с `kustomize.buildOptions: --enable-helm`. Сторонние компоненты ставятся отдельными Helm-Applications. Миграции — Job с ArgoCD PreSync hook.

## Последствия

Проще: окружения отличаются только патчами, общие шаблоны не дублируются, деплой из Git, откат через Git. Helm values остаются минимальными.

Сложнее: два инструмента и два уровня конфигурации. Нужно понимать, где менять значение — в чарте, values или overlay. ArgoCD требует дисциплины синхронизации и секретов. Локальная проверка требует `kustomize` с поддержкой Helm.

## Ссылки

- [Kustomize](https://kustomize.io/)
- [ArgoCD](https://argo-cd.readthedocs.io/)
- [Todo M3–M4](../../../TODO.md)
