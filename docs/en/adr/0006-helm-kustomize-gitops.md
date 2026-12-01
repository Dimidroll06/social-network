# 0006. Helm, Kustomize, and ArgoCD for deployment

**Language:** English · [Русский](../../ru/adr/0006-helm-kustomize-gitops.md)

- **Status:** accepted
- **Date:** 2026-12-01
- **Context:** [Architecture](../architecture.md), [Monorepo layout](../monorepo.md)

## Context and problem

Applications must run in k3s locally and on a single VPS. Dev and prod differ in replicas, resources, hosts, image tags, and the S3 endpoint. We need a GitOps approach without manual `kubectl apply` and without copy-pasted manifests.

## Considered options

1. Pure Helm with per-environment values. Templates are reused, but environment differences leak into templates and values grow.
2. Pure Kustomize. Transparent patches, but no Deployment/Service/Ingress templates, so much duplication.
3. Helm for packaging and Kustomize for environments. Helm describes the common part, Kustomize the differences.
4. Flux instead of ArgoCD. Workable, but ArgoCD offers a convenient UI and app-of-apps for a learning portfolio.

## Decision

An umbrella Helm chart `infra/helm/social-network` with shared templates and per-service values. Kustomize `base` inflates the chart through `helmCharts`; `dev` and `prod` overlays set replicas, resources, hosts, tags, and S3. ArgoCD uses app-of-apps and an ApplicationSet and builds overlays with `kustomize.buildOptions: --enable-helm`. Third-party components run as separate Helm Applications. Migrations are a Job with an ArgoCD PreSync hook.

## Consequences

Easier: environments differ only through patches, shared templates are not duplicated, deployment comes from Git, rollback goes through Git. Helm values stay minimal.

Harder: two tools and two configuration layers. You must know where to change a value: chart, values, or overlay. ArgoCD demands sync and secret discipline. Local validation requires `kustomize` with Helm support.

## Links

- [Kustomize](https://kustomize.io/)
- [ArgoCD](https://argo-cd.readthedocs.io/)
- [Todo M3–M4](../../../TODO.md)
