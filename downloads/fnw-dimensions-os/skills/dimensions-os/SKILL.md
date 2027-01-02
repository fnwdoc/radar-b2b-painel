---
name: dimensions-os
description: >-
  Abre o painel nativo FNW Dimensions OS no Antigravity (Vitrine das 4 Máquinas,
  Escada Oficial de Planos e Cortesia 3+3, Catálogo de Dimensões, Central de Licença & Perfis,
  White-Label e Gestão Admin). Use quando o usuário pedir /dimensions-os, "abrir dimensions os",
  "painel dimensions", "meus addons", "4 máquinas" ou "gerenciar licença no dimensions".
---

# FNW Dimensions OS — Painel Nativo Antigravity

Quando o usuário acionar `/dimensions-os` ou pedir para abrir o painel **Dimensions OS**, chame imediatamente a ferramenta MCP `open_dimensions_os` do servidor `fnw-dimensions-os_dimensions`.

- Se o usuário pedir uma aba específica, passe `tab`:
  - `"vitrine"` — Vitrine das 4 Máquinas & Addons (padrão)
  - `"planos"` — Escada Oficial de Planos, Cortesia 3+3, Parceiros & Coautoria
  - `"dimensoes"` — Catálogo de Dimensões (`dimensions/registry.json`)
  - `"licenca"` — Central de Licença & Perfis
  - `"branding"` — Marca Própria / White-Label (Franqueado e Admin)
  - `"admin"` — Gestão de Catálogo, Preços e Licenças na Nuvem (Admin Master)

Após chamar `open_dimensions_os`, confirme de forma breve em português que o painel foi aberto e informe o perfil ativo e os módulos liberados.
