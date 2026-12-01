# EOR Lab

An interactive companion to the Secondary and Enhanced Oil Recovery course (Dr. Alireza Kazemi). There is one page per chapter, and each page has an **Experiments** tab and a **Calculation sheet** tab that shows the slide equations with your numbers.

| Page | Chapter | Experiments |
|---|---|---|
| Overview | 1 Background | Recovery stages; E = E_D × E_V pore-volume breakdown |
| Pore scale | 2 Microscopic efficiency | Capillary rise, contact angle, transition zone, Corey / Naar–Henderson kr, Stone I/II and Naar–Henderson–Wygal three-phase kro, Jamin effect, pore doublet |
| Displacement | 3 Buckley–Leverett | Waterflood, tracer and polymer with a 3D reservoir view |
| Mobility ratio | 4 Mobility ratio | Mobility and M, finger growth, polymer viscosity for a target M, pressure cost, contact vs recovery |
| Reservoir sweep | 5 Macroscopic efficiency | Case P balance, Caudle–Witte five-spot, Claridge miscible flood, Dykstra–Parsons / Case L layers, layered five-spot, Craig and Spivak gravity |

**Shared values:** Swi, Sor, krw, kro, μw and μo are shared between pages (stored in the browser), so a change in one chapter carries to the others.

**Chart reads:** Figs 4.9, 4.10, 4.11, 4.17 and 4.18 are digitized from the slides. Results that use them are marked **chart read** and are good to about two significant figures.

## Tests
```bash
node eor-lab/tests/lab.test.mjs
node eor-lab/displacement/tests/physics.test.mjs
```
The tests check every worked example in the slides: capillary rise, Jamin, pore doublet, Case M, Case P, Caudle–Witte, Claridge, Case L, Dykstra–Parsons, Craig and Spivak.
