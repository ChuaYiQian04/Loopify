# Loopify – UI/UX Design Guidelines

Design Loopify using a modern minimalist SaaS interface inspired by Linear and Notion, with a clean, compact and professional appearance.

The interface should feel like a real production-ready marketplace rather than a generic AI-generated website template.

## Approved web refinements

Use the Collections homepage with two photographic choices above Recently listed. Keep search, sort and full filtering in Explore. Apply compact, softly rounded controls throughout. Desktop defaults are 34px buttons, a 56px header, 11px control corners, 16px media corners and 20px dialog corners. Use pill shapes for the search field and primary action. Keep generous touch targets on phones.

Share React UI through named TSX files in web/src/components and compose pages in web/src/pages. Use inline SVG icons from Lucide React. The tokens in web/src/index.css implement these refinements and take precedence over the earlier size suggestions below.

## 1. Design Style

- Modern minimalist design.
- Clean and compact layouts.
- Soft, muted green and neutral colours.
- Flat design with subtle borders.
- Minimal shadows.
- Consistent spacing and alignment.
- Rounded corners without excessive rounding.
- Monochrome outline icons.
- Clear visual hierarchy.
- Functional and information-focused layouts.
- Consistent design across all pages.

Avoid excessive decorative elements, oversized components, gradients, glassmorphism and unnecessary whitespace.

## 2. Colour Palette

Use the following colours consistently throughout the application:

- Primary brand: `#285943`
- Primary hover: `#1D4433`
- Sidebar background: `#E8F1EC`
- Active navigation: `#D2E8DA`
- Page background: `#FAFBFA`
- Card background: `#FFFFFF`
- Primary text: `#18201C`
- Secondary text: `#6B7280`
- Border: `#E5E7EB`
- Success: `#15803D`
- Warning: `#D97706`
- Error: `#DC2626`

Use green primarily for interactive elements, active navigation, primary buttons and meaningful status indicators.

Do not apply green to every component unnecessarily.

## 3. Typography

Use Inter as the primary font throughout the application.

Typography should be compact, readable and similar to professional SaaS applications. Avoid oversized headings and excessively bold text.

Use the following desktop font sizes:

| Element | Font size | Font weight |
|---|---|---|
| Page title | 22px | 600 |
| Section heading | 16px | 600 |
| Card heading | 14px | 500–600 |
| Body text | 13px | 400 |
| Sidebar navigation | 13px | 500 |
| Sidebar section label | 11px | 500 |
| Button text | 13px | 500 |
| Input text | 13px | 400 |
| Table header | 12px | 500–600 |
| Table content | 13px | 400 |
| Form label | 12px | 500 |
| Status badge | 11px | 500 |
| Secondary information | 12px | 400 |
| Dashboard statistics | 26px | 600 |

Use a consistent line height of approximately 1.4–1.5.

Do not reduce mobile typography to unreadable sizes. Use responsive typography and maintain accessible touch targets.

## 4. Content and Headline Rules

Do not use generic AI-generated headlines, promotional descriptions or unnecessary subtitles.

Avoid phrases such as:

- Welcome back!
- Here's what's happening today.
- Discover amazing preloved treasures.
- Your journey starts here.
- Manage your listings with ease.
- Unlock a better shopping experience.
- Here's how your shop is performing.
- Everything you need in one place.

Use simple, functional page titles instead:

- Overview
- Explore
- My listings
- Add listing
- Orders
- Offers
- Messages
- Favourites
- Transactions
- Users
- Categories
- Reports
- Settings

Do not add a small subtitle, eyebrow heading, tagline or explanatory sentence underneath or above every page title.

Only include supporting text when it provides necessary instructions, validation feedback or useful information.

## 5. Sidebar Navigation

Use a collapsible vertical sidebar inspired by Linear and Notion.

Requirements:

- Sidebar width: approximately 220px.
- Collapsed width: approximately 64px.
- Soft muted green background.
- Loopify logo positioned at the top.
- Small monochrome outline icons.
- Icon size: 16–18px.
- Navigation font size: 13px.
- Navigation item height: 36–40px.
- Consistent icon and text alignment.
- Subtle rounded active navigation background.
- Small notification badges where necessary.
- Minimal visual separators.
- User profile and settings near the bottom.
- Smooth collapse and expand transitions.

Avoid oversized navigation items, large icons and excessive spacing.

## 6. Layout and Spacing

Use a consistent spacing system based on multiples of 4px.

- Main content padding: 24px.
- Card padding: 16px.
- Component spacing: 12–16px.
- Form field spacing: 16px.
- Icon and text spacing: 8–10px.
- Card border radius: 8–12px.
- Button border radius: 6–8px.
- Input border radius: 6–8px.
- Border thickness: 1px.
- Top navigation height: 56–60px.

Maintain a compact but comfortable layout.

Avoid excessive empty space, oversized cards and unnecessary containers.

## 7. Buttons and Form Elements

Use simple and consistent components.

- Primary buttons: dark green background with white text.
- Secondary buttons: white background with subtle borders.
- Destructive buttons: red only when necessary.
- Desktop button height: 34–38px.
- Desktop input height: 36–40px.
- Button text: 13px.
- Input text: 13px.
- Form labels: 12px.
- Small outline icons.
- Clear hover, focus, disabled and loading states.

Use short, direct button labels such as:

- Add listing
- Save changes
- Edit
- Delete
- Cancel
- Apply filters
- Reset
- View all
- Export
- Send offer

Avoid unnecessarily large or full-width buttons on desktop interfaces.

## 8. Tables and Data Management

Use compact, professional data tables for seller and administrator management pages.

- Table header font size: 12px.
- Table content font size: 13px.
- Standard row height: 44–48px.
- Product image thumbnails: approximately 40px.
- Subtle horizontal row separators.
- Minimal vertical borders.
- Small status badges.
- Row selection checkboxes.
- Sorting indicators.
- Search and filtering controls.
- Pagination.
- Compact action menus.
- Row hover states.

Avoid wrapping every table cell in a coloured badge. Use plain text for ordinary information and badges only for meaningful statuses.

## 9. Dashboard Design

Keep dashboards functional and information-focused.

Include relevant components such as:

- Compact statistic cards.
- Sales and transaction charts.
- Listing status summaries.
- Recent orders.
- Pending reports.
- Recent activity.
- Date range filters.

Use simple chart colours and minimal chart decorations.

Every chart and statistic must have a clear label so users understand what the data represents.

Do not include unnecessary welcome messages, motivational text, promotional banners or decorative illustrations.

## 10. Marketplace Design

The customer-facing marketplace should follow the same visual identity while prioritizing product discovery.

Include:

- Compact navigation bar.
- Prominent but appropriately sized search field.
- Category navigation.
- Product filters.
- Product listing grid.
- Product images.
- Product title.
- Price in RM.
- Product condition.
- Seller information.
- Favourite button.
- Pagination or infinite scrolling.

Avoid oversized hero banners, generic sustainability slogans and excessive promotional sections.

Use functional section headings such as Recently listed, Categories, Recommended for you and Nearby listings.

Prioritize realistic preloved product photography rather than overly polished commercial stock photography.

## 11. Mobile Application

Maintain the same branding and design language across the React Native mobile application.

- Compact and readable layouts.
- Bottom tab navigation.
- Consistent outline icons.
- Clean product cards.
- Responsive typography.
- Accessible touch targets.
- Minimal page headings.
- Native-feeling interactions.
- Consistent forms and buttons.
- Appropriate loading and empty states.

Adapt the desktop layout for mobile rather than simply shrinking desktop components.

## 12. Required Design Screens

Apply this design system consistently to all Loopify screens, including:

### Marketplace

- Homepage
- Explore
- Search results
- Product details
- Seller profile
- Favourites
- Shopping cart
- Checkout
- Payment
- Order details

### User and Seller Management

- Overview
- My listings
- Add listing
- Edit listing
- Sales history
- Purchase history
- Orders
- Offers
- Messages
- Notifications
- Profile
- Address management
- Settings

### Administration

- Dashboard
- User management
- Listing management
- Category management
- Order management
- Transactions
- Reports
- Moderation
- Audit logs
- Settings

## 13. Implementation Instructions

Before designing or implementing any interface, read the existing Loopify project documentation and inspect the existing project structure.

Preserve the existing Loopify logo and brand identity.

Use reusable components and centralized design tokens for colours, typography, spacing, borders and component sizes.

Do not hardcode inconsistent styles across individual pages.

Use Lucide outline icons or an equivalent consistent icon library.

If using Figma MCP, create editable frames, reusable components, typography styles, colour variables and Auto Layout.

If implementing the interface in React or React Native, follow the same design specifications.

Save these design guidelines in `docs/ui-ux-design.md` and reference them from `AGENTS.md` so that future Codex sessions maintain the same visual identity.

Do not begin implementing UI features until the current development phase has been approved.

The final design should feel compact, refined, practical and intentionally designed by a professional product designer, without the typical appearance of an AI-generated dashboard.