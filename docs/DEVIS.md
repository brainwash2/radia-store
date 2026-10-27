# RadiaStore — Devis / Estimation Budgétaire

**Préparé par :** Direction Technique (CTO) — RadiaStore **Objet :** Coût de déploiement et d'exploitation de la plateforme e-commerce RadiaStore (Étape 11 — Lancement) **Devise principale :** Dinar Algérien (DZD). Taux de référence utilisé : **1 USD ≈ 135 DZD** (taux officiel indicatif, mi-octobre 2026 — à reconfirmer au moment du paiement, le taux parallèle et les frais de change bancaires pour les abonnements SaaS étrangers pouvant différer sensiblement du taux officiel).

> **Avertissement méthodologique.** Ce document est une estimation professionnelle, pas une offre contractuelle figée. Plusieurs postes (commission Chargily Pay sur CIB/EDAHABIA, tarif SMS algérien, tarif WhatsApp Cloud API pour l'Algérie) ne sont **pas publiés publiquement** par leurs fournisseurs respectifs et varient selon l'accord commercial négocié : ils sont marqués *« À confirmer »* ci-dessous avec une fourchette indicative construite à partir de données de marché comparables. Avant signature du devis définitif avec le Client, chaque poste marqué doit faire l'objet d'un devis direct auprès du fournisseur. Ce document n'est ni un avis juridique ni un avis financier réglementé.

---

## 1. Infrastructure & Hébergement (coûts récurrents)

### 1.1 VPS Algérien (conformité Loi 18-05)

La stack (Next.js 16 + Supabase auto-hébergé \[Postgres + Auth + Storage + Kong\] + Redis + Meilisearch, tous sous Docker) nécessite au minimum **8 Go de RAM / 2-4 vCore / 150-300 Go SSD** pour un MVP, et **16-32 Go de RAM / 4-8 vCore** pour une montée en charge. Supabase auto-hébergé est à lui seul gourmand en RAM (Postgres + Auth + Storage + Realtime + Studio + Kong tournent en parallèle) ; Redis et Meilisearch ajoutent chacun un service Docker permanent.

| Fournisseur | Offre | Specs | Prix public observé |
| --- | --- | --- | --- |
| **ICOSNET** (recommandé — opérateur algérien depuis 1999, datacenter propre) | VPS L / XL | 8-12 Go RAM, 2-4 vCore, 300-500 Go SSD | **13 900 – 23 900 DZD/mois HT** (tarif mensuel ; moins cher en engagement trimestriel/annuel) |
| ICOSNET | VPS MEGA / ULTIMATE (scale) | 16-32 Go RAM, 6-8 vCore, 750-1024 Go SSD | **35 000 – 59 000 DZD/mois HT** |
| AYRADE (alternative) | Cloud VPS 3-4 DZ | \~8-16 Go RAM classe | **22 000 – 34 000 DZD/mois** |
| AYRADE (scale) | Cloud VPS 6 DZ | 16 vCPU / 64 Go RAM / 2000 Go SSD | **98 000 DZD/mois** |

**Recommandation :** ICOSNET VPS L/XL pour le lancement (≈ **18 000 DZD/mois** en moyenne pondérée), montée vers VPS MEGA (≈ **40 000 DZD/mois**) dès que le trafic ou le catalogue le justifie. Frais de mise en service généralement **gratuits** chez les deux fournisseurs.

### 1.2 Noms de domaine

| Domaine | Canal recommandé | Coût |
| --- | --- | --- |
| **.dz** (principal) | Registraire algérien accrédité NIC.DZ/CERIST (souvent revendu directement par l'hébergeur VPS choisi — ICOSNET ou AYRADE proposent le service) | Tarif officiel du registre ≈ **1 000 DZD/an** ; prévoir **3 000 – 6 000 DZD/an tout compris** avec frais de dossier du revendeur local (justificatif de registre de commerce requis pour `.com.dz`) |
| **.dz via registraire étranger** (Gandi, 101domain, INWX…) | ⚠️ **À éviter** | Ces registraires facturent le `.dz` **50 à 100× plus cher** (350 – 700 €/an observés) car ils ne sont pas accrédités localement et répercutent des frais d'intermédiation lourds |
| **.com** (marque de secours / redirection) | Cloudflare Registrar (prix coûtant) ou Namecheap | **≈ 1 200 – 2 000 DZD/an** (≈ 9-15 $/an) |

### 1.3 Vercel Pro (staging / préview CI, pas la production)

Conformément à la Loi 18-05, **Vercel ne peut pas héberger la production** (le VPS algérien le fait) — il sert uniquement de pipeline de staging/preview automatique à chaque Pull Request.

| Poste | Prix |
| --- | --- |
| Vercel Pro, 1 siège développeur | **20 $/mois ≈ 2 700 DZD/mois** (inclut 1 To de bande passante et un crédit d'usage de 20 $) |
| Siège supplémentaire (si 2e développeur) | +20 $/mois ≈ +2 700 DZD/mois |

> **Note opérationnelle :** le paiement Vercel/Resend/SMS/Meta se fait en devise étrangère — prévoir une carte professionnelle habilitée au paiement international (allocation devises auto-entrepreneur/société) ; c'est une friction réelle et récurrente pour une structure algérienne, à anticiper dans la trésorerie.

### 1.4 SMTP transactionnel (Resend)

| Palier | Volume | Prix |
| --- | --- | --- |
| Free | 3 000 emails/mois (plafond 100/jour) | **0 DZD/mois** — suffisant pour le lancement (confirmations de commande, réinitialisation mot de passe) |
| Pro | 50 000 emails/mois | **20 $/mois ≈ 2 700 DZD/mois** — à prévoir dès que le volume de commandes dépasse \~100/jour |

---

## 2. Services Tiers & API (coûts variables à l'usage)

### 2.1 Passerelle SMS (vérification OTP)

**Point d'attention majeur :** les passerelles SMS internationales (Twilio, Plivo, Vonage) sont **spectaculairement plus chères** vers l'Algérie que les opérateurs/agrégateurs locaux.

| Canal | Prix par SMS | Pour 1 000 SMS |
| --- | --- | --- |
| Twilio / Plivo (international) | **≈ 0,20 – 0,26 $ ≈ 27 – 35 DZD/SMS** | ≈ **27 000 – 35 000 DZD** |
| Agrégateur/opérateur local algérien *(à confirmer — Mobilis/Djezzy/Ooredoo ou revendeur SMS local)* | **≈ 5 – 8 DZD/SMS** | ≈ **5 000 – 8 000 DZD** |

**Recommandation ferme : écarter Twilio/Vonage pour l'OTP et sourcer un agrégateur SMS local** (économie de 4 à 6×). Ce poste n'est **pas encore budgété précisément** — à solliciter directement auprès d'un revendeur SMS algérien.

**Estimation de volume réaliste.** Dans l'architecture actuelle, l'OTP ne sert **qu'une seule fois par client** (vérification du téléphone pour rattacher d'anciennes commandes invité) — ce n'est **pas** un envoi récurrent à chaque connexion ou commande. Les « 1 000 clients » demandés ne génèrent donc pas 1 000 SMS/mois en continu :

| Scénario | SMS/mois | Coût local (5-8 DZD) | Coût international (27-35 DZD) |
| --- | --- | --- | --- |
| Pic de lancement (1 000 clients historiques vérifient en une fois) | 1 000 (ponctuel, une seule fois) | **5 000 – 8 000 DZD** (ponctuel) | 27 000 – 35 000 DZD (ponctuel) |
| Régime de croisière (≈ 50-100 nouveaux clients/mois) | 50 – 100 | **250 – 800 DZD/mois** | 1 350 – 3 500 DZD/mois |

### 2.2 WhatsApp Business API (Étape 12 — Automatisation)

Meta a basculé la tarification du **par-conversation au par-message** le 1er juillet 2025 : chaque message est facturé selon sa catégorie (Marketing, Utilitaire, Authentification, Service — ce dernier **gratuit**, avec un quota de conversations de service offert chaque mois). Les tarifs varient fortement par pays ; **le tarif spécifique à l'Algérie n'est pas public dans les sources consultées** et doit être vérifié dans le tableau de bord Meta Business une fois le compte WhatsApp Business créé (ou auprès d'un BSP comme 360dialog/Twilio/Wati, qui ajoute sa propre marge au-dessus du tarif Meta).

| Catégorie | Usage prévu (Étape 12) | Fourchette indicative (marchés comparables) |
| --- | --- | --- |
| Service | Réponses au client dans les 24h | **Gratuit** (quota mensuel offert) |
| Utilitaire | Confirmation de commande, alertes stock bas, rapports quotidiens | **≈ 0,01 – 0,05 $/message** *(à confirmer pour l'Algérie)* |
| Authentification | OTP via WhatsApp (alternative au SMS) | Généralement la catégorie la moins chère *(à confirmer)* |
| Marketing | Promotions | Généralement la catégorie la plus chère — non prioritaire pour RadiaStore |

**Recommandation :** différer ce poste jusqu'à l'Étape 12 et obtenir un devis Meta/BSP précis avant engagement — il est **exclu du calcul du TCO fixe ci-dessous** pour le MVP, et provisionné forfaitairement pour le scénario Scale.

### 2.3 Chargily Pay (CIB / EDAHABIA)

D'après la documentation publique de Chargily : **aucun frais de mise en place, aucun abonnement mensuel.** Le taux de commission **CIB/EDAHABIA n'est pas publié** (il est « fixé par SATIM et la banque acquéreuse », donc négocié par marchand) ; seul le taux crypto (1,5 %) est publiquement affiché. Il n'existe donc **pas de pourcentage officiel fiable à citer** pour CIB/EDAHABIA.

| Poste | Statut |
| --- | --- |
| Frais d'intégration / abonnement | **0 DZD** |
| Commission par transaction CIB/EDAHABIA | **⚠️ À confirmer directement auprès de Chargily** — budgéter une fourchette prudente de **2 % à 5 % du montant encaissé** en attendant la grille tarifaire contractuelle |
| Commission crypto (hors périmètre RadiaStore) | 1,5 % (publié) |

> Chargily Pay reste marginal dans le volume de RadiaStore (COD = 95 % des commandes selon `CODEBASE_GUIDE.md` §4) : l'impact de ce pourcentage sur le TCO global est donc limité, mais il doit figurer dans le devis en tant que **coût variable proportionnel au chiffre d'affaires encaissé par carte**, pas en ligne fixe.

---

## 3. Développement & Main-d'œuvre (coût unique)

### 3.1 Valorisation du système livré (Étapes 0-10)

Méthode de valorisation : décomposition par lot fonctionnel, converti en jours-homme équivalents au marché (hors assistance IA, qui a compressé le **délai calendaire** mais pas la **valeur livrée** — le Client paie un système sécurisé et fonctionnel, pas des heures).

| Lot | Contenu | Jours-homme équivalents |
| --- | --- | --- |
| Modèle de données & migrations | 26 migrations SQL, RLS sur toutes les tables, RPCs `SECURITY DEFINER` | 15 |
| Authentification & sécurité | OTP HMAC, rate-limiting en base, CSP + nonces, HSTS, gestion des secrets | 10 |
| Catalogue & vitrine bilingue FR/AR | Produits, variantes, recherche, RTL | 12 |
| Tunnel de commande | `create_order_atomic` (verrous `FOR UPDATE`, idempotence, honeypot) | 8 |
| Paiements | COD, BaridiMob (preuve + file de vérification), webhook Chargily HMAC | 8 |
| Back-office admin | Dashboard, commandes, produits, **livraison (69 wilayas)**, utilisateurs/rôles, grilles TanStack Table v8 | 20 |
| Espace client | Historique, suivi de commande, OTP de rattachement, adresse | 8 |
| Durcissement (Étape 9) | CSP, error boundaries, cache Redis, Meilisearch, logging structuré | 8 |
| Tests | 133+ tests unitaires, scaffolding E2E Playwright | 6 |
| **Total** |  | **≈ 95 jours-homme (\~4,5 mois-personne)** |

À un taux journalier de marché pour du développement sur mesure sécurisé de ce niveau (fourchette **18 000 – 24 000 DZD/jour**, à ajuster selon le positionnement de l'agence) :

**Valorisation retenue : 1 800 000 – 2 200 000 DZD** (cohérente avec la fourchette évoquée par le Client, et justifiée poste par poste ci-dessus plutôt que forfaitaire).

### 3.2 Maintenance & SLA (récurrent)

| Formule | Contenu | Prix/mois |
| --- | --- | --- |
| **Essentiel** | Supervision uptime, vérification des sauvegardes, patchs de sécurité, 2h/mois de correctifs mineurs | **25 000 DZD** |
| **Standard** *(recommandé pour le lancement)* | + SLA de réponse 24-48h, 6h/mois d'évolutions, rapport mensuel | **50 000 DZD** |
| **Premium** *(recommandé en Scale)* | + astreinte prioritaire, 15h/mois, revue de sécurité trimestrielle | **90 000 DZD** |

---

## 4. Coût Total de Possession (TCO)

### 4.1 Coûts uniques

| Poste | Montant |
| --- | --- |
| Développement (Étapes 0-10) | **1 800 000 – 2 200 000 DZD** |
| Noms de domaine (1ère année, .dz + .com) | **≈ 5 000 DZD** |
| Mise en service VPS | 0 DZD (généralement gratuit) |
| **Total unique** | **≈ 1 805 000 – 2 205 000 DZD** |

### 4.2 Coûts récurrents mensuels (postes fixes — hors % Chargily, variable au CA)

| Poste | MVP (trafic faible) | Scale (trafic élevé) |
| --- | --- | --- |
| VPS Algérie | 18 000 DZD | 40 000 – 60 000 DZD |
| Vercel Pro (staging) | 2 700 DZD | 8 000 DZD (2-3 sièges + usage) |
| Resend (SMTP) | 0 DZD (palier gratuit) | 2 700 DZD |
| SMS OTP (régime de croisière, local) | 500 DZD | 3 000 DZD |
| WhatsApp Business API (Étape 12) | 0 DZD (non activé) | 10 000 DZD (provisionnel) |
| Maintenance & SLA | 50 000 DZD (Standard) | 90 000 DZD (Premium) |
| **Total mensuel fixe** | **≈ 71 200 DZD/mois** | **≈ 153 700 – 173 700 DZD/mois** |

*Chargily Pay (CIB/EDAHABIA) s'ajoute en sus, proportionnellement au chiffre d'affaires encaissé par carte — non inclus dans le total fixe ci-dessus.*

### 4.3 Projection annuelle

|  | MVP (trafic faible) | Scale (trafic élevé) |
| --- | --- | --- |
| Coût unique (Année 1) | 1 805 000 – 2 205 000 DZD | 1 805 000 – 2 205 000 DZD |
| Récurrent fixe (12 mois) | ≈ 854 000 DZD | ≈ 1 844 000 – 2 084 000 DZD |
| **Total Année 1** | **≈ 2 660 000 – 3 060 000 DZD** | **≈ 3 650 000 – 4 290 000 DZD** |
| **Récurrent seul (Année 2+)** | **≈ 854 000 DZD/an** | **≈ 1 844 000 – 2 084 000 DZD/an** |

*(+ commission Chargily Pay, variable, estimée 2-5 % du CA encaissé par carte CIB/EDAHABIA — à confirmer contractuellement).*

---

## 5. Postes à reconfirmer avant signature

| Poste | Pourquoi |
| --- | --- |
| Commission Chargily Pay CIB/EDAHABIA | Non publiée, fixée par accord marchand individuel |
| Tarif SMS local algérien | Pricing d'agrégateur local non public ; devis direct nécessaire |
| Tarif WhatsApp Cloud API Algérie | Dépend du tableau de bord Meta Business une fois le compte créé, ou de la marge du BSP choisi |
| Taux de change DZD effectif | Le taux officiel (≈135 DZD/$) diffère du coût réel supporté selon le moyen de paiement utilisé pour les abonnements étrangers |

*Document préparé à titre d'estimation professionnelle interne ; ne constitue pas un conseil juridique ou financier réglementé. Chaque fourniture doit être confirmée directement auprès du prestataire concerné avant intégration dans le devis final remis au Client.*
