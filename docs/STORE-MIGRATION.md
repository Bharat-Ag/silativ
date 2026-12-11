# Vitalis Lab: moving to a new Shopify store

Use this checklist each time the store moves to a new Shopify account, for example
when a free trial ends. Follow the parts in order. Part 1 is done with Shopify CLI.
Parts 2–6 are done by hand in the new store's admin.

> **Avoid repeat migrations.** A Shopify Partner account (free) gives you
> development stores with no trial end. You can transfer such a store to the client,
> and the client then picks a plan without migrating anything.

---

## Part 1: Theme (Shopify CLI)

1. Pull the live theme from the **old** store into an empty folder:
   ```bash
   shopify theme pull --store <old>.myshopify.com --theme <old-theme-id> --path <snapshot>
   ```
2. **Compact `config/settings_schema.json`** before pushing.
   - When pulled, the file comes back pretty-printed at about 545 KB, which is over
     Shopify's 512 KB limit.
   - If you push it like that, the push fails, followed by many misleading
     "Section type … does not exist" errors.
   ```bash
   python3 -c "import json;p='config/settings_schema.json';d=json.load(open(p));open(p,'w').write(json.dumps(d,ensure_ascii=False,separators=(',',':')))"
   ```
3. Push the snapshot to the **new** store as an unpublished theme:
   ```bash
   shopify theme push --store <new>.myshopify.com --unpublished --theme "Vitalis Lab" --path <snapshot>
   ```
4. Verify: pull the new theme into a second folder and compare it with the snapshot.
   All files should match.
5. **Publish the theme right away** (Online Store → Themes → ⋯ → Publish).
   - A new store stays behind its password page, so customers can't see it yet.
   - The page template dropdown only lists the published theme's templates, so the
     Vitalis templates must be live before you add pages (Part 3).
6. Keep a backup copy of the snapshot in `~/Documents/fr-b/backup/vitalis-live-<date>/`.

Push the **live snapshot**, not the repo. The repo holds unpushed local work.

---

## Part 2: Store settings

| Where | What |
|---|---|
| Settings → General → Store defaults → currency **Change formatting** | Put the € sign after the amount (see below) |
| Settings → General | Store name, contact email, language (Spanish), time zone |
| Settings → Markets | Spain / EU |
| Settings → Taxes and duties | Tax settings |
| Settings → Shipping and delivery | Rates for Spain and any other countries you sell to |
| Settings → Payments | Payment provider. **Without one, checkout can't take orders.** |
| Settings → Policies | Copy refund, privacy, terms, shipping and contact info from the old store |
| Settings → Notifications | Sender email, plus logo and colour for emails |
| Settings → Checkout → Customize | Checkout logo, colours and fonts. These are **not** part of the theme. |
| Online Store → Preferences | Homepage SEO title, meta description, social sharing image |

**Currency format** (all four fields):

| Field | Value |
|---|---|
| HTML with currency | `{{amount_with_comma_separator}} € EUR` |
| HTML without currency | `{{amount_with_comma_separator}} €` |
| Email with currency | `{{amount_with_comma_separator}} € EUR` |
| Email without currency | `{{amount_with_comma_separator}} €` |

---

## Part 3: Content

### 3.1 Files (Content → Files)

- **Source folder:** `~/Downloads/vitalis-assets/final/`. Upload the whole folder in one go.
- **Do not rename files.** The theme finds every image by its exact filename. If
  Shopify asks about a duplicate, choose **Replace**, not "Keep both", because
  "Keep both" adds a suffix like `_1` and the image won't be found.
- **Do not download images from the store's CDN** (`/cdn/shop/files/...`). It serves
  converted formats: files named `.webp` arrive as JPEG/PNG. Always use the
  original folder.

The theme uses these 51 files:

```
bg-vdo.webp            carton-icon.png         crt-1.webp              crt-2.webp
expert1.webp           faq-bg.webp             favicon.png             formula-hero.webp
hair-growth1.webp      hair-growth2.webp       hair-growth3.webp       hero-bg.webp
hwu-hero.webp          ingredient1.webp        ingredient2.webp        ingredient3.webp
james-after.webp       james-before.webp       marcus-after.webp       marcus-before.webp
michael-after.webp     michael-before.webp     tom-b-after.webp        tom-b-before.webp
mi-use-step-1.webp     mi-use-step-2.webp      mi-use-step-3.webp      mystery-gift.png
need-section.webp      process-section-img.webp product-1.png          product-2a.png
product-3a.png         product-4a.png          product-5a.png          product-tip.webp
results-hero.webp      scientific-bg.webp      section-overlay-main-product.webp
serum-applier.webp     serum-bottle.webp       tab-1.webp              tab-2.webp
tab-3.webp             team-mem1.webp          team-mem2.webp          tech-pg-hero.webp
techpg-product-desc.webp testimonial-img.webp  vitalis-logo.svg        vitalis-regalo-cepillo.avif
```

`vitalis-regalo-cepillo.avif` (the brush gift tile on the product page) is **not**
in the `final` folder. Either download it from the old store's Content → Files, or
upload `regalo-cepillo.png` and re-select it in the theme editor: Product page →
gift tiles → brush tile → Icon.

These files in the folder are used outside the theme, as product or variant images:
`1-month.png`, `3-month.png`, `5-month.png`, `one-time.png`, `pd1_thumbnail_1…7.webp`,
`vitalis-bottle.png`, `regalo-cepillo.png`.

### 3.2 Products and collections

1. Old store: Products → Export → **All products**, as CSV for Excel.
2. New store: Products → Import that CSV, **before** the old store closes, because
   the product images are imported from the old store's URLs.
3. These handles must match **exactly**:

   | Type | Handle | Used by |
   |---|---|---|
   | Product | `vitalis-regrowth-system` | Buttons and links |
   | Product | `cepillo-masajeador-capilar-regalo` | Cart gift reward 3 (the massager brush) |
   | Collection | `vitalis-regrowth-system` | Collection sections |
   | Collection | `all` | Created automatically |

4. Each product: status **Active** and available on the **Online Store** channel.
5. Plan card icons (1 / 3 / 5 Meses): use the variant metafield `custom.plan_icon`
   (see the metafield section below). **Don't** set the icons as variant images:
   variant images also appear in the product gallery.
6. Recreate any manual collections and add their products. Manual collection
   membership is not in the CSV.

**Metafields are optional.** The theme falls back to something sensible when each
one is empty:

| Metafield | If empty |
|---|---|
| Variant `custom.plan_icon` (file) | The plan cards and cart use the variant image |
| Variant `custom.subscription_discount` (number) | The subscription block's own discount setting is used |
| Product `reviews.rating` / `reviews.rating_count` | The PDP stars use the Rating block setting |

Which ones need manual work:

- **`reviews.rating` / `rating_count`: skip.** The PDP rating is set in the theme
  editor (Rating block → 4.5, "4,5/5"). These metafields are only filled by a
  reviews app, if you install one.
- **`subscription_discount`: skip.** With Shopify Subscriptions set up, the
  checkbox price comes from the selling plan itself. This metafield is only a
  fallback when a variant has no plan.
- **`plan_icon`: do it if the plan cards show icons** (`1-month.png`, `3-month.png`,
  `5-month.png`, `one-time.png`):
  1. Settings → Custom data → **Variants** → Add definition: name `Plan icon`,
     namespace and key `custom.plan_icon`, type **File** (images). Save.
  2. Products → Vitalis Regrowth System → click a variant (1 Mes) → scroll to
     **Metafields → Plan icon** → select `1-month.png` → Save.
  3. Repeat for 3 Meses (`3-month.png`) and 5 Meses (`5-month.png`). If you have a
     one-time variant, give it `one-time.png`.

  If you skip this step, the cards show each variant's own image, or the main
  product image if the variant has none.

### 3.3 Pages (Online Store → Pages)

Leave the body empty: all the page designs live in the templates. Contact is the
exception, where the body text shows above the form. For each page, set the
template in the **Theme template** dropdown, and set the **URL handle** under
Search engine listing → Edit.

| Title | URL handle | Theme template |
|---|---|---|
| Contacto | `contact` | contact |
| Resultados | `resultados` | resultados |
| Cómo se usa | `como-se-usa` | como-se-usa |
| La tecnología | `la-tecnologia` | la-tecnologia |
| Nuestra fórmula | `nuestra-formula` | nuestra-formula |
| PDP preview (only if used) | `pdp-preview` | pdp-preview |

`contact` and `resultados` **must** match exactly, because theme buttons link to them.
The other handles only need to match the menu links. In older stores, Cómo se usa had
the handle `vitalis-como-se-usa`; either handle works if the menu points to it.

If only "contact" shows in the dropdown, the Vitalis theme isn't published yet
(Part 1, step 5).

### 3.4 Menus (Content → Menus)

Content → Menus → Add menu (or open the existing one). The **handle** is shown under
the title and must match **exactly**; if Shopify makes it `footer-legal-1`, edit it
back. To add each item: **Add menu item** → type the name → in **Link**, search for
the page, policy or product in the table → Save.

**`main-menu`** (header navigation):

| # | Menu item name | Link |
|---|---|---|
| 1 | La tecnología | Pages → La tecnología (`/pages/la-tecnologia`) |
| 2 | Resultados | Pages → Resultados (`/pages/resultados`) |
| 3 | Nuestra Fórmula | Pages → Nuestra fórmula (`/pages/nuestra-formula`) |
| 4 | Cómo se usa | Pages → Cómo se usa (`/pages/como-se-usa`) |

**`footer`** (footer links):

| # | Menu item name | Link |
|---|---|---|
| 1 | Contacto | Pages → Contacto (`/pages/contact`) |
| 2 | Guía de uso | Pages → Cómo se usa (`/pages/como-se-usa`) |
| 3 | Envíos | Policies → Shipping policy (`/policies/shipping-policy`) |
| 4 | Devoluciones | Policies → Refund policy (`/policies/refund-policy`) |

**`footer-legal`** (bottom legal row):

| # | Menu item name | Link |
|---|---|---|
| 1 | Privacidad | Policies → Privacy policy (`/policies/privacy-policy`) |
| 2 | Términos | Policies → Terms of service (`/policies/terms-of-service`) |
| 3 | Información de producto | Products → Vitalis Regrowth System (`/products/vitalis-regrowth-system`) |

- **Fill in the policies (Settings → Policies) first.** A policy link only shows up
  in the Link search once that policy has text.
- In earlier stores, every one of these items linked to the homepage (`/`) as a
  placeholder. The links above are the intended targets.
- The **customer account menu** is Shopify's default menu, so only add the
  subscription management page to it (Part 4).

---

## Part 4: Apps

### Shopify Subscriptions (needed for the subscription checkbox price)

1. Install **Shopify Subscriptions**.
2. Create one plan **per variant**, set to Amount off with frequency in months:

   | Variant | Discount |
   |---|---|
   | 1 Mes | 10,00 € |
   | 3 Meses | check the amount; it was 2,01 € by mistake in an earlier store |
   | 5 Meses | 10,00 € |

3. Skip "Add subscriptions to product pages". The theme already has its own
   checkbox and picks up the plans automatically.
4. Customer accounts: add the subscription management page, and use "Add to menu".

### Other apps

- Microsoft Clarity is already in the theme (`layout/theme.liquid`), so it needs
  nothing.
- Reinstall any other apps from the old store, such as reviews or email marketing.

---

## Part 5: Optional data

| What | How |
|---|---|
| Customers | Customers → Export / Import (CSV) |
| URL redirects | Content → Menus → URL redirects → Export / Import |
| Discounts | Recreate by hand |
| Domain | Settings → Domains |
| Staff accounts | Settings → Users and permissions |
| Orders | Can't be imported natively; this needs a paid app such as Matrixify |

---

## Part 6: Verify before opening the store

- [ ] Theme editor: open the homepage, product page and each custom page. Re-select
      any product, collection, menu or image picker that shows empty.
- [ ] Theme settings → Cart rewards: reward 3 shows the brush product; the Mystery
      Box image shows.
- [ ] PDP: variant plan cards, trust badge, social proof, star rating, gift tiles.
- [ ] Subscription: tick the checkbox → add to cart → the cart and checkout show the
      subscription price for 1, 3 and 5 Meses.
- [ ] Cart drawer: gifts show once, in the gift box; the gift note appears under the
      items; prices show `49,95 €`.
- [ ] Pages: all five open, and the header and footer menus work.
- [ ] Test order using test mode or the Bogus Gateway: PDP → cart → checkout → order.
- [ ] Choose a plan → remove the storefront password when ready to launch.

---

## Migration history

| Date | Store | Theme ID |
|---|---|---|
| until 2026-12-07 | azpxp6-d4 → wx0syr-tk → f6m5jp-1g | |
| 2026-12-09 | gfibz1-1u | #190265884708 ("store-version") |
| 2026-12-11 | x21ndf-gr | #168681865454 ("Vitalis Lab") |
