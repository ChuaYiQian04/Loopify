# Loopify interface guide

[Project overview](../README.md) · [Web styles](../web/src/index.css) · [Mobile theme](../mobile/src/components/theme.ts) · [Admin layout](../web/src/AdminApp.css)

Loopify uses product photography, warm backgrounds and forest green across the website and mobile app. The admin dashboard uses the same brand with smaller headings and more room for records.

## Colour and type

| Use | Colour |
| --- | --- |
| Logo, primary buttons and active controls | Forest green `#285943` |
| Main text | Dark green `#192E25` |
| Secondary text | Grey green `#59665E` |
| Page background | Warm white `#FBFAF7` |
| Form fields and raised surfaces | White `#FFFFFF` |
| Dividers | Stone `#DEDFD9` |
| Selected options | Pale green `#E1EBDF` |

The [Loopify mark](../web/public/loopify.svg) appears beside the wordmark. Fraunces is the display face for marketplace headings. Inter is used for controls, body copy, prices and tables. Prices use Malaysian ringgit, with two decimal places.

## Shopping on the web

The [homepage](../web/src/pages/Home.tsx) introduces the marketplace through photography and category links. Explore combines keyword search, filters and sorting. Listing pages bring together photos, price, condition, seller information and delivery options. Shared listing and seller links open the corresponding record directly.

## Shopping on mobile

The five tabs are Home, Explore, Favourites, Cart and Account. On narrow phones the Favourites label shortens to Saved. A green marker and heavier icon identify the active tab without a background ripple.

- **Home** places the search field over the lower edge of the banner. The first listing gets a larger photo, followed by a two-column grid.
- **Explore and Favourites** offer grid and list views. The [product component](../mobile/src/components/Products.tsx) keeps the save action separate from opening a listing.
- **Listing details** show the photos first. The [gallery](../mobile/src/components/Gallery.tsx) supports swiping, thumbnails and an uncropped full-screen view. Message and cart actions stay within reach while scrolling.
- **Checkout** groups items by seller. Each group shows its delivery choice and total before the buyer places the orders.
- **Account** groups activity, marketplace shortcuts and preferences. Terms and privacy remains accessible to guests. Log out sits below the signed-in preferences.

## Administration

The [dashboard](../web/src/components/AdminOverview.tsx) links account, listing, report and refund counts to their records. The chart switches between order volume and simulated payments over seven or thirty days. Recent orders and audit activity give administrators a starting point for investigations.

The sidebar collapses on desktop and opens as a drawer on smaller screens. Search, filters and page numbers are reflected in the URL. Sorting applies to the current page. On phones, table rows become labelled records.

## Interaction and accessibility

| Situation | Expected behaviour |
| --- | --- |
| Keyboard navigation | Focus stays visible, follows the reading order and returns to the triggering control after a dialog closes. |
| Touch input | Icon actions have accessible names and touch targets of at least 44 logical pixels. |
| Forms | Labels remain visible while typing. Validation explains what needs correcting. |
| Loading or connection failure | A progress indicator distinguishes loading from an empty result. Recoverable errors offer a retry. |
| Status changes | Text accompanies colour for availability, orders and moderation decisions. |
| Destructive actions | The confirmation identifies the affected record and explains the consequence. |

## Component locations

| Area | Source |
| --- | --- |
| Website | [Components](../web/src/components/) and [pages](../web/src/pages/) |
| Administration | [Navigation and charts](../web/src/components/admin/) and [management styles](../web/src/pages/Administration.css) |
| Mobile | [Shared controls](../mobile/src/components/ui.tsx), [screens](../mobile/src/screens/) and [navigation](../mobile/src/navigation.ts) |
