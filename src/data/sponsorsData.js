/**
 * ============================================================================
 * SILICON PULSE // SPONSORS & PARTNERSHIPS CONFIGURATION
 * ============================================================================
 * Edit this single file to configure the #sponsors ("ALLIANCE // BACKERS & PARTNERS")
 * showcase and sponsorship inquiry contact email.
 *
 * 1. `sponsorContactEmail`:
 *    - Used by the primary "BECOME A SPONSOR →" mailto button and the inline
 *      direct email link in the permanent "BE A PART OF THE JOURNEY" block.
 *
 * 2. `sponsors`:
 *    - When `sponsors` is EMPTY (`[]`), the section cleanly displays an
 *      editorial announcement message instead of an empty gap or broken slider.
 *    - When `sponsors` contains 1 or more entries, logos render on a completely
 *      transparent background (no boxes or cards) and glide smoothly from
 *      right to left in a seamless infinite loop (pausing on hover and
 *      respecting `prefers-reduced-motion`).
 *    - Place logo PNG/SVG files with transparent backgrounds under
 *      `public/assets/sponsors/` and reference them as `"/assets/sponsors/..."`.
 *
 *    Each sponsor object supports:
 *    - `id`: unique string identifier (e.g. "sponsor-01")
 *    - `name`: company or partner organization name (crisp white)
 *    - `title`: partnership tier label (e.g. "PLATINUM PARTNER", "POWERED BY",
 *               "OFFICIAL KNOWLEDGE PARTNER")
 *    - `logoUrl`: path or URL to transparent-background logo image
 *    - `websiteUrl`: optional external website URL (if omitted/empty, renders
 *                    without an `<a>` wrapper)
 * ============================================================================
 */

export const sponsorContactEmail = 'siliconpulse@sltc.ac.lk';

/**
 * @type {Array<{
 *   id: string,
 *   name: string,
 *   title: string,
 *   logoUrl: string,
 *   websiteUrl?: string
 * }>}
 */
export const sponsors = [
  // Uncomment or paste sponsor objects below when official partners are revealed:
  // {
  //   id: 'sponsor-01',
  //   name: 'Example Silicon Labs',
  //   title: 'PLATINUM PARTNER',
  //   logoUrl: '/assets/sponsors/silicon-labs-white.png',
  //   websiteUrl: 'https://example.com',
  // },
  // {
  //   id: 'sponsor-02',
  //   name: 'Nova Power Systems',
  //   title: 'POWERED BY',
  //   logoUrl: '/assets/sponsors/nova-power-white.png',
  //   websiteUrl: 'https://example.com',
  // },
];

export const SPONSORS_DATA = {
  sponsorContactEmail,
  sponsors,
};

export default SPONSORS_DATA;
