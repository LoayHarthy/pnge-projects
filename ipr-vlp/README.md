# IPR & VLP Lab

An interactive nodal-analysis tool for production engineering. It draws inflow performance (IPR) and vertical lift performance (VLP) curves and finds the operating point. The IPR equations and worked numbers follow Lecture 3, *Reservoir deliverability: predicting IPR of oil wells using empirical models*.

## IPR models
| Model | Equation |
|---|---|
| Constant PI | qo = J (p̄r − pwf) |
| Vogel (saturated) | q/qmax = 1 − 0.2(pwf/p̄r) − 0.8(pwf/p̄r)² |
| Vogel composite (undersaturated, Beggs) | linear above pb; qb + (J pb/1.8)·Vogel(pwf/pb) below |
| Wiggins | q/qmax = 1 − 0.52(pwf/p̄r) − 0.48(pwf/p̄r)² |
| Standing (flow efficiency) | pwf′ = p̄r − FE(p̄r − pwf), FE = ln(0.472re/rw)/[ln(0.472re/rw) + S] |
| Fetkovich | qo = C(p̄r² − pwf²)ⁿ; case 3 when p̄r > pb |
| Darcy PSS + Vogel | J = 0.00708kh/[μoBo(ln(re/rw) − 0.75 + S)] |

**Compare models** overlays any number of them on one plot. **Future IPR** offers the 1st approximation, Fetkovich's cube rule, Standing's J* and Fetkovich's C ∝ p̄r.

## VLP
- Pressure traverses use Beggs & Brill (with the Payne holdup correction) and black-oil PVT correlations (Standing, Beggs–Robinson, Brill–Beggs Z, Lee–Gonzalez–Eakin).
- pwf is found with the **gradient-curve (equivalent depth) method**, the same procedure used with printed traverse charts (Gilbert 1954; Brown 1977). A direct march from the wellhead pressure is also available.
- The **Draw it by hand** tab lists the chart sheet, GLR line, equivalent depth and pwf for each rate.

## Sensitivity
Every input has a slider. You can also draw a family of curves for tubing ID, wellhead pressure, GOR, water cut, depth, skin or reservoir pressure, and pin a baseline.

## Tests
```bash
node tests/ipr-vlp.test.mjs
```
These check the lecture examples (Vogel 1097/496/1618 STB/d and psig; undersaturated 489/556/600/622 STB/d with J = 0.2). They also check physical limits of the VLP, such as the 0.433 psi/ft water gradient.
