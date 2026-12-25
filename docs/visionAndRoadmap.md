# Spotix vision

**Spot it. Fix it.** · The feature plan lives in [roadmap.md](roadmap.md). This page
explains why Spotix exists and what it could become.

## The problem

Potholes, garbage, broken footpaths and overflowing drains are part of daily life
in Indian cities. Ways to report them already exist. What usually goes missing is
everything after "submitted": people cannot see what happened, so they stop
reporting.

**Reporting was never the problem. Staying was.** Spotix is built around closing
that loop.

## How Spotix closes the loop

1. **Report.** Take a photo. An OpenAI vision model, called through the OpenAI
   API, suggests the issue type, severity, title and description. The citizen
   checks and edits it before submitting.
2. **Locate.** The report is matched to its ward and appears on a public map.
3. **Track.** A short code such as `BLR-7F3K2Q` shows where the report stands.
4. **Act.** Citizens can take on a cleanup, team up by username, and upload a
   photo as proof. An admin reviews it before the report is marked resolved.
5. **Return.** Points, tiers and ward leaderboards give people a reason to come
   back.
6. **Learn.** Repeated reports in one place become a hotspot with a suggested
   fix, such as a community bin or a drainage inspection.

## How it can help society

| Who | What they could gain |
|---|---|
| Citizens | A report that takes a photo and a few taps, and a visible answer to "what happened next?" |
| Pedestrians, children, older and disabled people | Broken footpaths and open drains made visible as safety hazards |
| Resident groups and volunteers | A shared list of nearby problems, and credit for the work they do |
| Civic bodies | Located, categorised, photographed reports, and evidence of where problems keep returning |
| Researchers, students and journalists | A public picture of civic problems by ward, with open data exports planned |
| Developers | A complete, readable example of maps, spatial queries and AI in public-interest software |

These are goals, not measured results. Spotix currently runs on demo data and has
not been evaluated with a city or a community.

## How big it can become

Each stage depends on the one before it, and on people maintaining it.

1. **One dependable neighbourhood.** A small group uses it for real, and the
   whole loop from report to verified fix holds up.
2. **A city.** Bengaluru is the starting point: 369 wards in five corporations
   are already modelled. Local volunteers review proof, and residents can use
   the app in Kannada as well as English.
3. **Many cities.** Another city would need its ward boundaries, and a few
   Bengaluru-specific rules made configurable: the coordinate limits, the `BLR`
   tracking prefix and the map's starting view.
4. **Shared civic infrastructure.** Open exports, dashboards and connections to
   municipal systems let the same reports serve residents, researchers and civic
   bodies.

## Why open source

- **Trust.** Anyone can check how reports are handled, how points are awarded and
  what the AI is asked to do.
- **Local knowledge.** People who live in a city know its wards, languages and
  problems best.
- **Reuse.** A town, college or resident group can run its own copy under the MIT
  License.
- **Continuity.** A civic tool should be able to outlive any one maintainer.

What the project needs most is reviewers, translators, ward data with clear
licences, phone testing and patient maintenance. Start with
[CONTRIBUTING.md](../CONTRIBUTING.md).

## Principles

- AI assists; the citizen decides what is submitted.
- Points follow verified outcomes, not claims.
- Viewing is public; acting needs an account.
- Planned features are never presented as finished.
- Spotix is an independent project. It is not a government service and is not
  affiliated with or endorsed by any government body.
