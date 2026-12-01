# -*- coding: utf-8 -*-
"""
================================================================================
SIMULADOR INDUSTRIAL DE PLANTA DE PRODUCCIÓN DE HIDRÓGENO POR SMR
(Steam Methane Reforming) — PFD Interactivo e Inspector Termodinámico de Equipos
================================================================================

SUSTENTO BIBLIOGRÁFICO ESTRICTO ([1]–[7]):
[1] J. Xu and G. F. Froment, "Methane steam reforming, methanation and
    water-gas shift: I. Intrinsic kinetics," AIChE Journal, vol. 35, no. 1,
    pp. 88–96, 1989 (Ecs. 12–14, p. 91).
[2] J. R. Rostrup-Nielsen, J. Sehested, and J. K. Nørskov, "Hydrogen and
    synthesis gas by steam- and CO2 reforming," Advances in Catalysis,
    vol. 47, pp. 65–139, 2002 (Secs. 2.1 y 3.2, pp. 71–91).
[3] A. P. Simpson and A. E. Lutz, "Exergy analysis of hydrogen production via
    steam methane reforming," International Journal of Hydrogen Energy,
    vol. 32, no. 18, pp. 4811–4820, 2007 (Sec. 2.1, Tabla 1, p. 4813).
[4] A. Boyano et al., "Exergoenvironmental analysis of a steam methane
    reforming process for hydrogen production," Energy, vol. 36, no. 4,
    pp. 2202–2214, 2011 (Sec. 2, Tabla 1, pp. 2203–2205).
[5] M. V. Twigg, Ed., Catalyst Handbook, 2nd ed., Manson Publishing, 1996
    (Caps. 5–6, pp. 225–339).
[6] U.S. DOE / NETL, "Comparison of Commercial, State-of-the-Art, Fossil-Based
    Hydrogen Production Technologies," Report DOE/NETL-2022/3241, 2022
    (Tabla 3-1 y Exhibits 3-1 a 3-3).
[7] P. J. Linstrom and W. G. Mallard, Eds., NIST Chemistry WebBook, NIST
    Standard Reference Database Number 69 (DOI: 10.18434/T4D303).
================================================================================
"""

from io import BytesIO
import numpy as np
import pandas as pd
from scipy.optimize import brentq
import plotly.graph_objects as go
from plotly.subplots import make_subplots
import streamlit as st

# ==============================================================================
# 1. CONFIGURACIÓN DE PÁGINA Y ESTILOS CSS
# ==============================================================================
st.set_page_config(
    page_title="Simulador Planta H2 — Reformado de Metano con Vapor (SMR)",
    page_icon="⚗️",
    layout="wide",
    initial_sidebar_state="expanded",
)

st.markdown(
    """
    <style>
    /* Contenedor general y tipografía */
    .block-container {
        padding-top: 1.2rem;
        padding-bottom: 2.5rem;
    }
    /* Estilo botones de equipos del PFD */
    div.stButton > button {
        width: 100%;
        min-height: 68px;
        border-radius: 10px;
        font-weight: 600;
        font-size: 0.84rem;
        line-height: 1.25;
        padding: 0.45rem 0.4rem;
        transition: all 0.18s ease-in-out;
        border: 1.5px solid #cbd5e1;
        box-shadow: 0 2px 4px rgba(15, 23, 42, 0.06);
    }
    div.stButton > button:hover {
        transform: translateY(-2px);
        box-shadow: 0 6px 14px rgba(14, 116, 144, 0.18);
        border-color: #0284c7;
    }
    div.stButton > button[kind="primary"] {
        background: linear-gradient(135deg, #0369a1 0%, #0284c7 100%);
        border: 2px solid #0c4a6e;
        color: #ffffff;
        box-shadow: 0 4px 12px rgba(3, 105, 161, 0.35);
    }
    .pfd-wrapper {
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 12px;
        padding: 10px 12px 6px 12px;
        margin-bottom: 0.75rem;
        box-shadow: inset 0 1px 3px rgba(15, 23, 42, 0.04);
    }
    .section-badge {
        display: inline-block;
        background: #e0f2fe;
        color: #075985;
        font-weight: 700;
        font-size: 0.78rem;
        padding: 3px 10px;
        border-radius: 999px;
        margin-bottom: 6px;
        letter-spacing: 0.02em;
    }
    .kpi-strip {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 10px 14px;
        margin-bottom: 0.8rem;
    }
    </style>
    """,
    unsafe_allow_html=True,
)

# ==============================================================================
# 2. BASE DE DATOS TERMODINÁMICA Y PROPIEDADES (NIST Chemistry WebBook [7])
# ==============================================================================
SPECIES = ["CH4", "C2H6", "C3H8", "H2O", "CO", "CO2", "H2", "N2"]

# Propiedades de gas ideal para las 8 especies [7]:
# - MW: Masa molar [kg/kmol]
# - dHf_298: Entalpía estándar de formación gas ideal a 298.15 K [kJ/mol = MJ/kmol]
# - Cp(T) = A + B*T + C*T^2 + D*T^3 [J/(mol·K)], T en [K] (rango 298–1500 K) [7]
# - atoms: Estequiometría atómica (C, H, O, N) para auditoría de conservación
THERMO_DB = {
    "CH4": {
        "MW": 16.043,
        "dHf_298": -74.870,  # [7]
        "Cp": (19.25, 5.213e-2, 1.197e-5, -1.132e-8),  # [7]
        "atoms": {"C": 1, "H": 4, "O": 0, "N": 0},
    },
    "C2H6": {
        "MW": 30.070,
        "dHf_298": -83.850,  # [7]
        "Cp": (5.409, 1.781e-1, -6.938e-5, 8.713e-9),  # [7]
        "atoms": {"C": 2, "H": 6, "O": 0, "N": 0},
    },
    "C3H8": {
        "MW": 44.097,
        "dHf_298": -104.700,  # [7]
        "Cp": (-4.224, 3.063e-1, -1.586e-4, 3.215e-8),  # [7]
        "atoms": {"C": 3, "H": 8, "O": 0, "N": 0},
    },
    "H2O": {
        "MW": 18.015,
        "dHf_298": -241.826,  # H2O(g) [7]
        "Cp": (32.24, 1.924e-3, 1.055e-5, -3.596e-9),  # [7]
        "atoms": {"C": 0, "H": 2, "O": 1, "N": 0},
    },
    "CO": {
        "MW": 28.010,
        "dHf_298": -110.530,  # [7]
        "Cp": (30.87, -1.285e-2, 2.789e-5, -1.272e-8),  # [7]
        "atoms": {"C": 1, "H": 0, "O": 1, "N": 0},
    },
    "CO2": {
        "MW": 44.010,
        "dHf_298": -393.510,  # [7]
        "Cp": (19.80, 7.344e-2, -5.602e-5, 1.715e-8),  # [7]
        "atoms": {"C": 1, "H": 0, "O": 2, "N": 0},
    },
    "H2": {
        "MW": 2.016,
        "dHf_298": 0.000,  # [7]
        "Cp": (27.14, 9.274e-3, -1.381e-5, 7.645e-9),  # [7]
        "atoms": {"C": 0, "H": 2, "O": 0, "N": 0},
    },
    "N2": {
        "MW": 28.013,
        "dHf_298": 0.000,  # [7]
        "Cp": (31.15, -1.357e-2, 2.680e-5, -1.168e-8),  # [7]
        "atoms": {"C": 0, "H": 0, "O": 0, "N": 2},
    },
}

# Agua líquida estándar a 298.15 K [7]
DHF_H2O_LIQ_298 = -285.830  # kJ/mol = MJ/kmol [7]
CP_H2O_LIQ = 75.32  # J/(mol·K) para condensado líquido a ~40 °C [7]

# Parámetros de Antoine para H2O (293–343 K, P en bar, T en K) [7]:
# log10(P_sat [bar]) = A - B / (T [K] + C)
ANTOINE_H2O = {"A": 5.20389, "B": 1733.926, "C": -39.485}  # [7]

# Poder Calorífico Inferior (LHV) molar a 298.15 K [kJ/mol = MJ/kmol]
# Calculado de forma 100% consistente con dHf_298 [7] (combustión a CO2(g) y H2O(g))
LHV_MOLAR = {
    "CH4": -(THERMO_DB["CO2"]["dHf_298"] + 2.0 * THERMO_DB["H2O"]["dHf_298"] - THERMO_DB["CH4"]["dHf_298"]),
    "C2H6": -(2.0 * THERMO_DB["CO2"]["dHf_298"] + 3.0 * THERMO_DB["H2O"]["dHf_298"] - THERMO_DB["C2H6"]["dHf_298"]),
    "C3H8": -(3.0 * THERMO_DB["CO2"]["dHf_298"] + 4.0 * THERMO_DB["H2O"]["dHf_298"] - THERMO_DB["C3H8"]["dHf_298"]),
    "CO": -(THERMO_DB["CO2"]["dHf_298"] - THERMO_DB["CO"]["dHf_298"]),
    "H2": -(THERMO_DB["H2O"]["dHf_298"] - THERMO_DB["H2"]["dHf_298"]),
    "H2O": 0.0,
    "CO2": 0.0,
    "N2": 0.0,
}

# Referencias bibliográficas completas [1]–[7]
REFERENCIAS = [
    '[1] J. Xu and G. F. Froment, "Methane steam reforming, methanation and water-gas shift: I. Intrinsic kinetics," AIChE Journal, vol. 35, no. 1, pp. 88–96, 1989 (Ecs. 12–14, p. 91).',
    '[2] J. R. Rostrup-Nielsen, J. Sehested, and J. K. Nørskov, "Hydrogen and synthesis gas by steam- and CO2 reforming," Advances in Catalysis, vol. 47, pp. 65–139, 2002 (Secs. 2.1 y 3.2, pp. 71–91).',
    '[3] A. P. Simpson and A. E. Lutz, "Exergy analysis of hydrogen production via steam methane reforming," International Journal of Hydrogen Energy, vol. 32, no. 18, pp. 4811–4820, 2007 (Sec. 2.1, Tabla 1, p. 4813).',
    '[4] A. Boyano et al., "Exergoenvironmental analysis of a steam methane reforming process for hydrogen production," Energy, vol. 36, no. 4, pp. 2202–2214, 2011 (Sec. 2, Tabla 1, pp. 2203–2205).',
    '[5] M. V. Twigg, Ed., Catalyst Handbook, 2nd ed., Manson Publishing, 1996 (Caps. 5–6, pp. 225–339).',
    '[6] U.S. DOE / NETL, "Comparison of Commercial, State-of-the-Art, Fossil-Based Hydrogen Production Technologies," Report DOE/NETL-2022/3241, 2022 (Tabla 3-1 y Exhibits 3-1 a 3-3).',
    '[7] P. J. Linstrom and W. G. Mallard, Eds., NIST Chemistry WebBook, NIST Standard Reference Database Number 69 (DOI: 10.18434/T4D303).',
]


# ==============================================================================
# 3. FUNCIONES TERMODINÁMICAS Y MOTOR DE EQUILIBRIO QUÍMICO
# ==============================================================================
def molar_enthalpy_gas(sp: str, T_K: float) -> float:
    """
    Entalpía molar absoluta de gas ideal [kJ/mol = MJ/kmol] a T_K [K] [7]:
    h_i(T) = dHf_298 + integral(298.15 -> T) Cp_i(T) dT / 1000
    """
    T0 = 298.15
    A, B, C, D = THERMO_DB[sp]["Cp"]
    sensible_J_mol = (
        A * (T_K - T0)
        + 0.5 * B * (T_K**2 - T0**2)
        + (1.0 / 3.0) * C * (T_K**3 - T0**3)
        + 0.25 * D * (T_K**4 - T0**4)
    )
    return THERMO_DB[sp]["dHf_298"] + sensible_J_mol / 1000.0


def molar_enthalpy_water_liq(T_K: float) -> float:
    """Entalpía molar absoluta de agua líquida [kJ/mol = MJ/kmol] a T_K [K] [7]."""
    return DHF_H2O_LIQ_298 + CP_H2O_LIQ * (T_K - 298.15) / 1000.0


def stream_enthalpy(n_dict: dict, T_C: float, phase: str = "gas") -> float:
    """Entalpía total de una corriente [MJ/h] a T_C [°C] [7]."""
    T_K = T_C + 273.15
    if phase == "liquid_water":
        return n_dict["H2O"] * molar_enthalpy_water_liq(T_K)
    return sum(n_dict[sp] * molar_enthalpy_gas(sp, T_K) for sp in SPECIES)


def stream_lhv(n_dict: dict) -> float:
    """Flujo de energía química en base LHV [MJ/h] de una corriente [7]."""
    return sum(n_dict[sp] * LHV_MOLAR[sp] for sp in SPECIES)


def p_sat_h2o_bar(T_C: float) -> float:
    """Presión de vapor de agua pura [bar] mediante ecuación de Antoine [7]."""
    T_K = T_C + 273.15
    log10_p = ANTOINE_H2O["A"] - ANTOINE_H2O["B"] / (T_K + ANTOINE_H2O["C"])
    return 10.0**log10_p


def kp1_smr(T_eq_K: float) -> float:
    """Constante de equilibrio SMR Kp1(T) [bar^2] — Xu & Froment (1989) Ec. 12 [1]."""
    return float(np.exp(-26830.0 / T_eq_K + 30.114))


def kp2_wgs(T_eq_K: float) -> float:
    """Constante de equilibrio WGS Kp2(T) [-] — Xu & Froment (1989) Ec. 13 [1]."""
    return float(np.exp(4400.0 / T_eq_K - 4.036))


def solve_wgs_extent(n_in: dict, Kp2: float) -> float:
    """
    Resuelve analíticamente el avance de reacción WGS (xi_2) [kmol/h]:
        CO + H2O <=> CO2 + H2
        Kp2 = (n_CO2 * n_H2) / (n_CO * n_H2O)  [1]
    Garantiza raíz única dentro del dominio físico estricto.
    """
    a = n_in["CO"]
    b = n_in["H2O"]
    c = n_in["CO2"]
    d = n_in["H2"]

    x_lo = max(-c, -d)
    x_hi = min(a, b)
    if x_hi <= x_lo + 1e-14:
        return 0.0

    # Ecuación cuadrática: (Kp2 - 1) x^2 - [Kp2(a+b) + c + d] x + (Kp2*a*b - c*d) = 0
    A_q = Kp2 - 1.0
    B_q = -(Kp2 * (a + b) + c + d)
    C_q = Kp2 * a * b - c * d

    if abs(A_q) < 1e-10:
        xi = -C_q / B_q
        return float(np.clip(xi, x_lo + 1e-12, x_hi - 1e-12))

    disc = max(0.0, B_q**2 - 4.0 * A_q * C_q)
    sqrt_disc = np.sqrt(disc)
    r1 = (-B_q - sqrt_disc) / (2.0 * A_q)
    r2 = (-B_q + sqrt_disc) / (2.0 * A_q)

    # Seleccionar la raíz estrictamente dentro de [x_lo, x_hi]
    if x_lo - 1e-9 <= r1 <= x_hi + 1e-9:
        return float(np.clip(r1, x_lo + 1e-12, x_hi - 1e-12))
    if x_lo - 1e-9 <= r2 <= x_hi + 1e-9:
        return float(np.clip(r2, x_lo + 1e-12, x_hi - 1e-12))

    # Respaldo numérico robusto mediante brentq si hubiera error de redondeo extremo
    eps = 1e-12 * max(1.0, x_hi - x_lo)
    return float(
        brentq(
            lambda x: ((c + x) * (d + x)) / ((a - x) * (b - x)) - Kp2,
            x_lo + eps,
            x_hi - eps,
        )
    )


def solve_reformer_r101(
    n_in: dict,
    T_SMR_C: float,
    P_SMR_bar: float,
    dT_app_SMR: float,
) -> dict:
    """
    Motor de equilibrio simultáneo para el Reformador Primario R-101:
    1) Craqueo irreversible con vapor de hidrocarburos superiores C2+ [2]:
       C2H6 + 2 H2O -> 2 CO + 5 H2
       C3H8 + 3 H2O -> 3 CO + 7 H2
    2) Equilibrio acoplado SMR + WGS [1, 5]:
       - T_eq_SMR = (T_SMR - dT_app_SMR) + 273.15 [K] [1, 5]
       - T_eq_WGS = T_SMR + 273.15 [K] (WGS rápida en equilibrio térmico) [1, 5]
    Reduce el sistema 2D (xi_1, xi_2) a 1D monótono en xi_1 para convergencia exacta.
    """
    # Paso 1: Craqueo completo de C2H6 y C3H8 [2]
    n_c2 = n_in["C2H6"]
    n_c3 = n_in["C3H8"]
    n0 = {
        "CH4": n_in["CH4"],
        "C2H6": 0.0,
        "C3H8": 0.0,
        "H2O": n_in["H2O"] - 2.0 * n_c2 - 3.0 * n_c3,
        "CO": n_in["CO"] + 2.0 * n_c2 + 3.0 * n_c3,
        "CO2": n_in["CO2"],
        "H2": n_in["H2"] + 5.0 * n_c2 + 7.0 * n_c3,
        "N2": n_in["N2"],
    }
    n0_tot = sum(n0.values())

    T_eq_SMR_K = (T_SMR_C - dT_app_SMR) + 273.15
    T_eq_WGS_K = T_SMR_C + 273.15
    Kp1 = kp1_smr(T_eq_SMR_K)
    Kp2 = kp2_wgs(T_eq_WGS_K)

    # Dominio físico exacto de xi_1 garantizando concentraciones positivas en todas las especies
    xi1_lo = max(
        -(n0["CO"] + n0["CO2"]),
        -(n0["H2"] + n0["CO"]) / 4.0,
        -(n0["H2"] + n0["H2O"]) / 2.0,
    )
    xi1_hi = min(n0["CH4"], n0["H2O"] + n0["CO2"])

    def eval_state(xi1: float):
        n_mid = {
            "CH4": n0["CH4"] - xi1,
            "C2H6": 0.0,
            "C3H8": 0.0,
            "H2O": n0["H2O"] - xi1,
            "CO": n0["CO"] + xi1,
            "CO2": n0["CO2"],
            "H2": n0["H2"] + 3.0 * xi1,
            "N2": n0["N2"],
        }
        xi2 = solve_wgs_extent(n_mid, Kp2)
        n_out = {
            "CH4": n_mid["CH4"],
            "C2H6": 0.0,
            "C3H8": 0.0,
            "H2O": n_mid["H2O"] - xi2,
            "CO": n_mid["CO"] - xi2,
            "CO2": n_mid["CO2"] + xi2,
            "H2": n_mid["H2"] + xi2,
            "N2": n_mid["N2"],
        }
        n_tot = n0_tot + 2.0 * xi1
        return n_out, xi2, n_tot

    def residual_ln_kp1(xi1: float) -> float:
        n_out, _, n_tot = eval_state(xi1)
        Q1 = (
            (n_out["CO"] * (n_out["H2"] ** 3))
            / (n_out["CH4"] * n_out["H2O"] * (n_tot**2))
            * (P_SMR_bar**2)
        )
        return float(np.log(Q1) - np.log(Kp1))

    span = xi1_hi - xi1_lo
    eps = 1e-10 * max(1.0, span)
    xi1_sol = float(brentq(residual_ln_kp1, xi1_lo + eps, xi1_hi - eps, xtol=1e-12))
    n_out, xi2_sol, n_tot_out = eval_state(xi1_sol)

    # Conversión efectiva de CH4 (y de carbono hidrocarburo total)
    conv_CH4 = (1.0 - n_out["CH4"] / n_in["CH4"]) * 100.0 if n_in["CH4"] > 0 else 0.0
    C_hc_in = n_in["CH4"] + 2.0 * n_in["C2H6"] + 3.0 * n_in["C3H8"]
    conv_C_hc = (1.0 - n_out["CH4"] / C_hc_in) * 100.0 if C_hc_in > 0 else 0.0

    return {
        "n_out": n_out,
        "xi_SMR": xi1_sol,
        "xi_WGS": xi2_sol,
        "Kp1": Kp1,
        "Kp2": Kp2,
        "T_eq_SMR_C": T_SMR_C - dT_app_SMR,
        "T_eq_WGS_C": T_SMR_C,
        "conv_CH4_pct": conv_CH4,
        "conv_C_hc_pct": conv_C_hc,
        "n_tot_out": n_tot_out,
    }


def solve_adiabatic_wgs(n_in: dict, T_in_C: float, dT_app_C: float) -> dict:
    """
    Resuelve un reactor adiabático de desplazamiento agua-gas (HTS o LTS) [1, 5, 6]:
    - Equilibrio exotérmico WGS: T_eq = (T_out + dT_app) + 273.15 [K] [5]
      (Para reacciones exotérmicas, la aproximación real al equilibrio corresponde
      a una temperatura de equilibrio superior a la temperatura de salida).
    - Balance de energía adiabático: H_out(T_out, xi) - H_in(T_in) = 0 [6, 7].
    """
    H_in = stream_enthalpy(n_in, T_in_C, phase="gas")

    def energy_residual(T_out_C: float) -> float:
        T_eq_K = (T_out_C + dT_app_C) + 273.15
        Kp2 = kp2_wgs(T_eq_K)
        xi = solve_wgs_extent(n_in, Kp2)
        n_try = n_in.copy()
        n_try["CO"] -= xi
        n_try["H2O"] -= xi
        n_try["CO2"] += xi
        n_try["H2"] += xi
        return stream_enthalpy(n_try, T_out_C, phase="gas") - H_in

    T_out_C = float(brentq(energy_residual, T_in_C - 120.0, T_in_C + 350.0, xtol=1e-9))
    T_eq_K = (T_out_C + dT_app_C) + 273.15
    Kp2 = kp2_wgs(T_eq_K)
    xi_sol = solve_wgs_extent(n_in, Kp2)

    n_out = n_in.copy()
    n_out["CO"] -= xi_sol
    n_out["H2O"] -= xi_sol
    n_out["CO2"] += xi_sol
    n_out["H2"] += xi_sol

    conv_CO = (xi_sol / n_in["CO"] * 100.0) if n_in["CO"] > 1e-12 else 0.0
    return {
        "n_out": n_out,
        "T_in_C": T_in_C,
        "T_out_C": T_out_C,
        "T_eq_C": T_out_C + dT_app_C,
        "Kp2": Kp2,
        "xi_WGS": xi_sol,
        "conv_CO_pct": conv_CO,
    }


def simulate_plant(params: dict) -> dict:
    """
    Simula de forma estacionaria y rigurosa toda la planta SMR (7 equipos, S1–S10).
    """
    F_GN = params["F_GN"]
    y_GN = params["y_GN"]
    SC = params["SC"]
    T_SMR = params["T_SMR"]
    P_SMR = params["P_SMR"]
    dT_app_SMR = params["dT_app_SMR"]
    dT_app_HTS = params["dT_app_HTS"]
    dT_app_LTS = params["dT_app_LTS"]
    eta_PSA = params["eta_PSA"]
    eta_rad = params["eta_rad"]

    # Perfil realista de presiones a lo largo del tren [4, 6]
    P_S1 = P_SMR + 2.5
    P_HDS = P_SMR + 2.0
    P_S2 = P_SMR + 2.0
    P_S3 = P_SMR + 1.0
    P_S4 = P_SMR
    P_HTS = P_SMR - 0.5
    P_S5 = P_SMR - 1.0
    P_V101 = P_SMR - 1.5
    P_S8 = P_SMR - 2.5
    P_S9 = 1.3   # Gas de cola PSA a baja presión hacia quemadores [4, 6]
    P_S10 = 1.5  # Gas natural combustible suplementario [4, 6]

    # --- S1: Gas Natural Fresco (25 °C) [6] ---
    n_S1 = {sp: F_GN * y_GN.get(sp, 0.0) for sp in SPECIES}
    T_S1 = 25.0

    # --- [HDS-101] Desulfurador ZnO (370 °C) [5, 6] ---
    # Remoción de trazas de azufre (<0.1 ppmv H2S); especies mayoritarias conservadas
    T_HDS = 370.0
    n_HDS = n_S1.copy()
    Q_HDS = stream_enthalpy(n_HDS, T_HDS) - stream_enthalpy(n_S1, T_S1)  # MJ/h

    # --- S2: Vapor de Proceso (350 °C) [2, 6] ---
    # Definición industrial S/C = mol H2O / mol Carbono hidrocarburo [2, 5]
    C_hc_S1 = n_S1["CH4"] + 2.0 * n_S1["C2H6"] + 3.0 * n_S1["C3H8"]
    F_steam = SC * C_hc_S1
    n_S2 = {sp: (F_steam if sp == "H2O" else 0.0) for sp in SPECIES}
    T_S2 = 350.0

    # --- [E-101] Precalentador y Mezcla -> S3 (600 °C) [3, 4, 6] ---
    T_S3 = 600.0
    n_S3 = {sp: n_HDS[sp] + n_S2[sp] for sp in SPECIES}
    Q_E101 = stream_enthalpy(n_S3, T_S3) - (
        stream_enthalpy(n_HDS, T_HDS) + stream_enthalpy(n_S2, T_S2)
    )  # MJ/h

    # --- [R-101] Reformador Primario -> S4 (T_SMR, P_SMR) [1, 2, 3, 4, 5] ---
    res_R101 = solve_reformer_r101(n_S3, T_SMR, P_SMR, dT_app_SMR)
    n_S4 = res_R101["n_out"]
    T_S4 = T_SMR
    Q_R101 = stream_enthalpy(n_S4, T_S4) - stream_enthalpy(n_S3, T_S3)  # MJ/h (>0 endotérmico)

    # --- [HTS / LTS] Reactores Shift (Entradas 350 °C y 205 °C) [1, 5, 6] ---
    T_HTS_in = 350.0  # [6]
    Q_WHB = stream_enthalpy(n_S4, T_HTS_in) - stream_enthalpy(n_S4, T_S4)  # MJ/h (<0 recuperación calor)
    res_HTS = solve_adiabatic_wgs(n_S4, T_HTS_in, dT_app_HTS)
    n_HTS_out = res_HTS["n_out"]

    T_LTS_in = 205.0  # [6]
    Q_inter_shift = stream_enthalpy(n_HTS_out, T_LTS_in) - stream_enthalpy(
        n_HTS_out, res_HTS["T_out_C"]
    )  # MJ/h (<0 enfriamiento inter-etapa)
    res_LTS = solve_adiabatic_wgs(n_HTS_out, T_LTS_in, dT_app_LTS)
    n_S5 = res_LTS["n_out"]
    T_S5 = res_LTS["T_out_C"]
    Q_shift_cooling_total = Q_WHB + Q_inter_shift  # MJ/h

    # Conversión global de CO en el tren Shift (HTS + LTS)
    conv_CO_total_shift = (
        (1.0 - n_S5["CO"] / n_S4["CO"]) * 100.0 if n_S4["CO"] > 1e-12 else 0.0
    )

    # --- [V-101] Flash Condensador (40 °C) -> S6 (Condensado) y S7 (Gas Seco) [4, 6, 7] ---
    T_flash = 40.0  # [4, 6]
    P_sat_40 = p_sat_h2o_bar(T_flash)
    y_H2O_sat = min(0.999, P_sat_40 / P_V101)
    F_dry_S5 = sum(n_S5[sp] for sp in SPECIES if sp != "H2O")
    n_H2O_vap_eq = F_dry_S5 * (y_H2O_sat / (1.0 - y_H2O_sat))

    if n_S5["H2O"] > n_H2O_vap_eq:
        n_H2O_S7 = n_H2O_vap_eq
        n_H2O_S6 = n_S5["H2O"] - n_H2O_vap_eq
    else:
        n_H2O_S7 = n_S5["H2O"]
        n_H2O_S6 = 0.0

    n_S6 = {sp: (n_H2O_S6 if sp == "H2O" else 0.0) for sp in SPECIES}
    n_S7 = {sp: (n_H2O_S7 if sp == "H2O" else n_S5[sp]) for sp in SPECIES}
    T_S6 = T_flash
    T_S7 = T_flash
    Q_V101 = (
        stream_enthalpy(n_S7, T_S7, phase="gas")
        + stream_enthalpy(n_S6, T_S6, phase="liquid_water")
        - stream_enthalpy(n_S5, T_S5, phase="gas")
    )  # MJ/h (<0 enfriamiento + condensación)

    # --- [PSA-101] Purificador H2 -> S8 (H2 99.99%) y S9 (Gas Cola PSA) [3, 4, 6] ---
    T_S8 = T_flash
    T_S9 = T_flash
    n_H2_prod = eta_PSA * n_S7["H2"]
    n_S8 = {sp: (n_H2_prod if sp == "H2" else 0.0) for sp in SPECIES}
    n_S9 = {sp: n_S7[sp] - n_S8[sp] for sp in SPECIES}
    Q_PSA = 0.0  # Proceso isotérmico de adsorción por cambio de presión [6]

    # --- [F-101] Horno Radiante -> Cierre Energético y S10 (GN Combustible) [4, 7] ---
    Q_horno_req = max(0.0, Q_R101) / eta_rad  # MJ/h [4]
    Q_LHV_S9 = stream_lhv(n_S9)  # MJ/h [7]
    LHV_GN_molar = sum(y_GN.get(sp, 0.0) * LHV_MOLAR[sp] for sp in SPECIES)  # MJ/kmol
    Q_trim_req = max(0.0, Q_horno_req - Q_LHV_S9)
    Q_exceso_S9 = max(0.0, Q_LHV_S9 - Q_horno_req)
    F_S10 = Q_trim_req / LHV_GN_molar if LHV_GN_molar > 0 else 0.0
    n_S10 = {sp: F_S10 * y_GN.get(sp, 0.0) for sp in SPECIES}
    T_S10 = 25.0

    # Balance de combustión en F-101 (con 15% exceso de aire seco, 21% O2 / 79% N2) [4]
    excess_air = 0.15
    n_fuel_tot = {sp: n_S9[sp] + n_S10[sp] for sp in SPECIES}
    O2_stoich = (
        2.0 * n_fuel_tot["CH4"]
        + 3.5 * n_fuel_tot["C2H6"]
        + 5.0 * n_fuel_tot["C3H8"]
        + 0.5 * n_fuel_tot["CO"]
        + 0.5 * n_fuel_tot["H2"]
    )
    O2_air = O2_stoich * (1.0 + excess_air)
    N2_air = O2_air * (0.79 / 0.21)
    n_flue = {
        "CO2": (
            n_fuel_tot["CO2"]
            + n_fuel_tot["CH4"]
            + 2.0 * n_fuel_tot["C2H6"]
            + 3.0 * n_fuel_tot["C3H8"]
            + n_fuel_tot["CO"]
        ),
        "H2O": (
            n_fuel_tot["H2O"]
            + 2.0 * n_fuel_tot["CH4"]
            + 3.0 * n_fuel_tot["C2H6"]
            + 4.0 * n_fuel_tot["C3H8"]
            + n_fuel_tot["H2"]
        ),
        "O2": O2_air - O2_stoich,
        "N2": n_fuel_tot["N2"] + N2_air,
    }
    # Calor disponible en sección convectiva del horno [4]
    Q_convectiva_disp = Q_horno_req * (1.0 - eta_rad)

    # Diccionario estructurado de corrientes S1–S10 (más corriente interna HDS_out y HTS_out)
    def make_stream(tag, name, T_C, P_bar, n_dict, phase="gas"):
        F_tot = sum(n_dict.values())
        m_tot = sum(n_dict[sp] * THERMO_DB[sp]["MW"] for sp in SPECIES)
        y_dict = {sp: (n_dict[sp] / F_tot if F_tot > 1e-12 else 0.0) for sp in SPECIES}
        return {
            "tag": tag,
            "name": name,
            "T_C": T_C,
            "P_bar": P_bar,
            "F_tot": F_tot,
            "m_tot_kg_h": m_tot,
            "n": n_dict,
            "y": y_dict,
            "phase": phase,
            "H_MJ_h": stream_enthalpy(n_dict, T_C, phase=phase),
            "LHV_MJ_h": stream_lhv(n_dict),
        }

    streams = {
        "S1": make_stream("S1", "GN Fresco", T_S1, P_S1, n_S1),
        "S1_HDS": make_stream("S1'", "GN Desulfurado", T_HDS, P_HDS, n_HDS),
        "S2": make_stream("S2", "Vapor", T_S2, P_S2, n_S2),
        "S3": make_stream("S3", "Mezcla 600°C", T_S3, P_S3, n_S3),
        "S4": make_stream("S4", "Syngas Reformado", T_S4, P_S4, n_S4),
        "S4_HTS": make_stream("S4'", "Salida HTS", res_HTS["T_out_C"], P_HTS, n_HTS_out),
        "S5": make_stream("S5", "Syngas Shift", T_S5, P_S5, n_S5),
        "S6": make_stream("S6", "Condensado", T_S6, P_V101, n_S6, phase="liquid_water"),
        "S7": make_stream("S7", "Gas Seco a PSA", T_S7, P_V101, n_S7),
        "S8": make_stream("S8", "H2 Producto 99.99%", T_S8, P_S8, n_S8),
        "S9": make_stream("S9", "Gas Cola PSA", T_S9, P_S9, n_S9),
        "S10": make_stream("S10", "GN Combustible", T_S10, P_S10, n_S10),
    }

    # --- Auditoría Atómica Global (Envolvente del Tren de Proceso: S1 + S2 -> S6 + S8 + S9) ---
    atomic_audit = []
    for elem in ["C", "H", "O", "N"]:
        in_atoms = sum(
            (n_S1[sp] + n_S2[sp]) * THERMO_DB[sp]["atoms"][elem] for sp in SPECIES
        )
        out_atoms = sum(
            (n_S6[sp] + n_S8[sp] + n_S9[sp]) * THERMO_DB[sp]["atoms"][elem]
            for sp in SPECIES
        )
        diff = out_atoms - in_atoms
        closure_pct = (out_atoms / in_atoms * 100.0) if in_atoms > 1e-12 else 100.0
        atomic_audit.append(
            {
                "Elemento": elem,
                "Entrada (S1 + S2) [kmol át./h]": in_atoms,
                "Salida (S6 + S8 + S9) [kmol át./h]": out_atoms,
                "Desbalance Absoluto [kmol át./h]": diff,
                "Cierre Atómico [%]": closure_pct,
            }
        )

    # --- Indicadores Globales de Desempeño de Planta ---
    H2_kg_h = streams["S8"]["m_tot_kg_h"]
    H2_tpd = H2_kg_h * 24.0 / 1000.0
    LHV_H2_out = streams["S8"]["LHV_MJ_h"]
    LHV_GN_in_total = streams["S1"]["LHV_MJ_h"] + streams["S10"]["LHV_MJ_h"]
    eta_global_LHV = (LHV_H2_out / LHV_GN_in_total * 100.0) if LHV_GN_in_total > 0 else 0.0
    CO2_emitted_kg_h = n_flue["CO2"] * THERMO_DB["CO2"]["MW"]
    specific_CO2 = CO2_emitted_kg_h / H2_kg_h if H2_kg_h > 0 else 0.0

    kpis = {
        "H2_kmol_h": streams["S8"]["F_tot"],
        "H2_kg_h": H2_kg_h,
        "H2_tpd": H2_tpd,
        "eta_global_LHV_pct": eta_global_LHV,
        "conv_CH4_SMR_pct": res_R101["conv_CH4_pct"],
        "conv_CO_shift_pct": conv_CO_total_shift,
        "Q_R101_MW": Q_R101 / 3600.0,
        "Q_horno_MW": Q_horno_req / 3600.0,
        "F_S10_kmol_h": F_S10,
        "specific_CO2_kg_per_kgH2": specific_CO2,
        "CO2_emitted_kg_h": CO2_emitted_kg_h,
    }

    units = {
        "HDS-101": {
            "Q_MJ_h": Q_HDS,
            "Q_kW": Q_HDS / 3.6,
            "T_in": T_S1,
            "T_out": T_HDS,
            "P_in": P_S1,
            "P_out": P_HDS,
        },
        "E-101": {
            "Q_MJ_h": Q_E101,
            "Q_kW": Q_E101 / 3.6,
            "C_hc_S1": C_hc_S1,
            "F_steam": F_steam,
            "SC": SC,
            "T_out": T_S3,
            "P_out": P_S3,
        },
        "R-101": {
            "Q_MJ_h": Q_R101,
            "Q_kW": Q_R101 / 3.6,
            **res_R101,
            "T_in": T_S3,
            "T_out": T_S4,
            "P_out": P_S4,
            "dT_app": dT_app_SMR,
        },
        "HTS-LTS": {
            "Q_WHB_MJ_h": Q_WHB,
            "Q_WHB_kW": Q_WHB / 3.6,
            "Q_inter_MJ_h": Q_inter_shift,
            "Q_inter_kW": Q_inter_shift / 3.6,
            "Q_total_MJ_h": Q_shift_cooling_total,
            "Q_total_kW": Q_shift_cooling_total / 3.6,
            "HTS": res_HTS,
            "LTS": res_LTS,
            "conv_CO_total_pct": conv_CO_total_shift,
            "dT_app_HTS": dT_app_HTS,
            "dT_app_LTS": dT_app_LTS,
            "P_HTS": P_HTS,
            "P_LTS": P_S5,
        },
        "V-101": {
            "Q_MJ_h": Q_V101,
            "Q_kW": Q_V101 / 3.6,
            "T_flash": T_flash,
            "P_flash": P_V101,
            "P_sat_bar": P_sat_40,
            "y_H2O_sat": y_H2O_sat,
            "cond_frac_pct": (n_H2O_S6 / n_S5["H2O"] * 100.0) if n_S5["H2O"] > 1e-12 else 0.0,
        },
        "PSA-101": {
            "Q_MJ_h": Q_PSA,
            "Q_kW": 0.0,
            "eta_PSA": eta_PSA,
            "T_op": T_flash,
            "P_in": P_V101,
            "P_H2": P_S8,
            "P_tail": P_S9,
        },
        "F-101": {
            "Q_R101_MJ_h": Q_R101,
            "Q_R101_kW": Q_R101 / 3.6,
            "Q_horno_MJ_h": Q_horno_req,
            "Q_horno_kW": Q_horno_req / 3.6,
            "Q_LHV_S9_MJ_h": Q_LHV_S9,
            "Q_LHV_S9_kW": Q_LHV_S9 / 3.6,
            "Q_trim_MJ_h": Q_trim_req,
            "Q_trim_kW": Q_trim_req / 3.6,
            "Q_exceso_S9_MJ_h": Q_exceso_S9,
            "Q_convectiva_MJ_h": Q_convectiva_disp,
            "Q_convectiva_kW": Q_convectiva_disp / 3.6,
            "eta_rad": eta_rad,
            "LHV_GN_molar": LHV_GN_molar,
            "frac_S9_pct": (min(Q_LHV_S9, Q_horno_req) / Q_horno_req * 100.0) if Q_horno_req > 0 else 0.0,
            "n_flue": n_flue,
            "O2_air": O2_air,
            "N2_air": N2_air,
            "excess_air": excess_air,
        },
    }

    return {
        "streams": streams,
        "units": units,
        "atomic_audit": pd.DataFrame(atomic_audit),
        "kpis": kpis,
    }


# ==============================================================================
# 4. GENERADOR DEL DIAGRAMA DE FLUJO DE PROCESO (PFD) EN SVG DINÁMICO
# ==============================================================================
def build_pfd_svg(sim: dict, selected_eq: str) -> str:
    """
    Construye el PFD interactivo completo (izquierda a derecha) con las 7 unidades
    de proceso y las 10 corrientes principales (S1 a S10) etiquetadas en tiempo real
    con T (°C), P (bar) y F (kmol/h). Resalta visualmente el equipo seleccionado.
    """
    S = sim["streams"]
    Q_rad_MW = sim["units"]["R-101"]["Q_MJ_h"] / 3600.0

    def eq_style(eq_id: str, default_fill: str, default_stroke: str):
        if selected_eq == eq_id:
            return (
                "#e0f2fe",  # fill activo
                "#0284c7",  # stroke activo
                "3.5",      # stroke-width activo
                'filter="url(#glow)"',
                True,
            )
        return (default_fill, default_stroke, "2", "", False)

    def stream_pill(x, y, w, h, tag, title, s_obj, accent="#0369a1", bg="#ffffff"):
        t_str = f"{s_obj['T_C']:.1f}°C | {s_obj['P_bar']:.1f} bar"
        f_str = f"F = {s_obj['F_tot']:.1f} kmol/h"
        return f"""
<g>
  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="7" fill="{bg}" stroke="{accent}" stroke-width="1.4"/>
  <rect x="{x}" y="{y}" width="{w}" height="19" rx="6" fill="{accent}"/>
  <text x="{x + w/2}" y="{y + 13}" text-anchor="middle" font-size="10.2" font-weight="700" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif">{tag}: {title}</text>
  <text x="{x + w/2}" y="{y + 36}" text-anchor="middle" font-size="10" font-weight="600" fill="#0f172a" font-family="Segoe UI, Arial, sans-serif">{t_str}</text>
  <text x="{x + w/2}" y="{y + 52}" text-anchor="middle" font-size="10" font-weight="700" fill="{accent}" font-family="Segoe UI, Arial, sans-serif">{f_str}</text>
</g>"""

    def equip_box(eq_id, x, y, w, h, code, line1, line2, sub_info, fill_d, stroke_d):
        fill, stroke, sw, filt, is_sel = eq_style(eq_id, fill_d, stroke_d)
        badge = ""
        if is_sel:
            badge = f"""
  <rect x="{x + w/2 - 42}" y="{y - 14}" width="84" height="16" rx="8" fill="#0284c7"/>
  <text x="{x + w/2}" y="{y - 3}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif">ACTIVO</text>"""
        return f"""
<g {filt}>
  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>
  <text x="{x + w/2}" y="{y + 20}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0f172a" font-family="Segoe UI, Arial, sans-serif">[{code}]</text>
  <text x="{x + w/2}" y="{y + 37}" text-anchor="middle" font-size="10.2" font-weight="600" fill="#1e293b" font-family="Segoe UI, Arial, sans-serif">{line1}</text>
  <text x="{x + w/2}" y="{y + 51}" text-anchor="middle" font-size="9.6" fill="#334155" font-family="Segoe UI, Arial, sans-serif">{line2}</text>
  <text x="{x + w/2}" y="{y + h - 8}" text-anchor="middle" font-size="9.2" font-weight="700" fill="{stroke}" font-family="Segoe UI, Arial, sans-serif">{sub_info}</text>
  {badge}
</g>"""

    svg_raw = f"""
<svg viewBox="0 0 1600 432" width="100%" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e2e8f0" stroke-width="0.6"/>
    </pattern>
    <filter id="glow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#0284c7" flood-opacity="0.45"/>
    </filter>
    <marker id="arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#0369a1"/>
    </marker>
    <marker id="arr-cyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#0891b2"/>
    </marker>
    <marker id="arr-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626"/>
    </marker>
    <marker id="arr-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706"/>
    </marker>
    <marker id="arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669"/>
    </marker>
    <marker id="arr-purple" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed"/>
    </marker>
  </defs>

  <!-- Fondo técnico -->
  <rect x="0" y="0" width="1600" height="432" rx="10" fill="#f8fafc"/>
  <rect x="0" y="0" width="1600" height="432" rx="10" fill="url(#grid)"/>

  <!-- Título del plano PFD -->
  <text x="16" y="24" font-size="12.5" font-weight="800" fill="#0f172a" font-family="Segoe UI, Arial, sans-serif">
    DIAGRAMA DE FLUJO DE PROCESO (PFD) — PLANTA INDUSTRIAL SMR DE HIDRÓGENO
  </text>
  <text x="16" y="40" font-size="10.2" fill="#475569" font-family="Segoe UI, Arial, sans-serif">
    Haz clic en los botones de equipo debajo del diagrama para inspeccionar catalizador, ecuaciones T/P y balance detallado.
  </text>

  <!-- ==================== TUBERÍAS Y FLECHAS ==================== -->
  <!-- S1 -> HDS-101 -->
  <line x1="126" y1="158" x2="152" y2="158" stroke="#0369a1" stroke-width="2.8" marker-end="url(#arr-blue)"/>

  <!-- HDS-101 -> E-101 -->
  <line x1="258" y1="158" x2="320" y2="158" stroke="#0369a1" stroke-width="2.8" marker-end="url(#arr-blue)"/>
  <text x="289" y="149" text-anchor="middle" font-size="9" font-weight="600" fill="#334155" font-family="Segoe UI, Arial, sans-serif">370°C</text>
  <text x="289" y="172" text-anchor="middle" font-size="8.5" fill="#64748b" font-family="Segoe UI, Arial, sans-serif">S1' Desulf.</text>

  <!-- S2 -> E-101 -->
  <line x1="378" y1="74" x2="378" y2="118" stroke="#0891b2" stroke-width="2.8" marker-end="url(#arr-cyan)"/>

  <!-- E-101 -> R-101 (S3) -->
  <line x1="432" y1="158" x2="572" y2="158" stroke="#d97706" stroke-width="3.0" marker-end="url(#arr-amber)"/>

  <!-- R-101 -> HTS/LTS (S4) -->
  <line x1="700" y1="158" x2="840" y2="158" stroke="#dc2626" stroke-width="3.2" marker-end="url(#arr-red)"/>

  <!-- HTS/LTS -> V-101 (S5) -->
  <line x1="958" y1="158" x2="1096" y2="158" stroke="#d97706" stroke-width="3.0" marker-end="url(#arr-amber)"/>

  <!-- V-101 -> PSA-101 (S7) -->
  <line x1="1198" y1="158" x2="1322" y2="158" stroke="#0369a1" stroke-width="3.0" marker-end="url(#arr-blue)"/>

  <!-- PSA-101 -> S8 (H2 Producto) -->
  <line x1="1430" y1="158" x2="1456" y2="158" stroke="#059669" stroke-width="3.4" marker-end="url(#arr-green)"/>

  <!-- V-101 -> S6 (Condensado) -->
  <line x1="1148" y1="196" x2="1148" y2="246" stroke="#0891b2" stroke-width="2.8" marker-end="url(#arr-cyan)"/>

  <!-- PSA-101 -> F-101 (Reciclo S9 Gas Cola PSA) -->
  <polyline points="1378,196 1378,376 712,376" fill="none" stroke="#7c3aed" stroke-width="2.8" stroke-dasharray="7,3" marker-end="url(#arr-purple)"/>

  <!-- S10 -> F-101 (GN Combustible) -->
  <line x1="464" y1="348" x2="560" y2="348" stroke="#7c3aed" stroke-width="2.8" marker-end="url(#arr-purple)"/>

  <!-- F-101 -> R-101 (Transferencia de calor radiante Q_R-101) -->
  <line x1="612" y1="302" x2="612" y2="206" stroke="#dc2626" stroke-width="2.4" stroke-dasharray="4,3" marker-end="url(#arr-red)"/>
  <line x1="637" y1="302" x2="637" y2="206" stroke="#dc2626" stroke-width="2.8" stroke-dasharray="4,3" marker-end="url(#arr-red)"/>
  <line x1="662" y1="302" x2="662" y2="206" stroke="#dc2626" stroke-width="2.4" stroke-dasharray="4,3" marker-end="url(#arr-red)"/>
  <rect x="572" y="242" width="130" height="24" rx="6" fill="#fef2f2" stroke="#dc2626" stroke-width="1.2"/>
  <text x="637" y="258" text-anchor="middle" font-size="10.2" font-weight="800" fill="#b91c1c" font-family="Segoe UI, Arial, sans-serif">Q_R101 = {Q_rad_MW:.2f} MW</text>

  <!-- ==================== BLOQUES DE EQUIPOS (7) ==================== -->
  {equip_box("HDS-101", 154, 120, 104, 76, "HDS-101", "Desulfurador", "Lecho ZnO", f"{S['S1_HDS']['T_C']:.0f}°C", "#ffffff", "#475569")}
  {equip_box("E-101", 322, 120, 110, 76, "E-101", "Precalentador", "& Mezcla S/C", f"S/C = {sim['units']['E-101']['SC']:.2f}", "#ffffff", "#0891b2")}
  {equip_box("R-101", 574, 114, 126, 88, "R-101", "Reformador", "Primario (Ni)", f"X_CH4={sim['units']['R-101']['conv_CH4_pct']:.1f}%", "#fff7ed", "#c2410c")}
  {equip_box("HTS-LTS", 842, 120, 116, 76, "HTS / LTS", "Reactores Shift", "Fe-Cr / Cu-Zn", f"X_CO={sim['units']['HTS-LTS']['conv_CO_total_pct']:.1f}%", "#fefce8", "#b45309")}
  {equip_box("V-101", 1098, 120, 100, 76, "V-101", "Flash", "Condensador", f"{sim['units']['V-101']['T_flash']:.0f}°C", "#ecfeff", "#0e7490")}
  {equip_box("PSA-101", 1324, 120, 106, 76, "PSA-101", "Purificador", "Adsorción H2", f"η={sim['units']['PSA-101']['eta_PSA']*100:.0f}%", "#ecfdf5", "#047857")}
  {equip_box("F-101", 562, 304, 148, 86, "F-101", "Horno Radiante", "Quemador SMR", f"η_rad={sim['units']['F-101']['eta_rad']*100:.0f}% | {sim['units']['F-101']['Q_horno_kW']/1000:.2f} MW", "#fef2f2", "#b91c1c")}

  <!-- ==================== ETIQUETAS DE CORRIENTES (S1–S10) ==================== -->
  {stream_pill(8, 125, 118, 62, "S1", "GN Fresco", S["S1"], "#0369a1")}
  {stream_pill(314, 10, 128, 62, "S2", "Vapor", S["S2"], "#0891b2")}
  {stream_pill(440, 82, 126, 62, "S3", "Mezcla 600°C", S["S3"], "#d97706")}
  {stream_pill(708, 82, 126, 62, "S4", "Syngas Ref.", S["S4"], "#dc2626")}
  {stream_pill(964, 82, 126, 62, "S5", "Syngas Shift", S["S5"], "#d97706")}
  {stream_pill(1082, 248, 132, 62, "S6", "Condensado", S["S6"], "#0891b2")}
  {stream_pill(1200, 82, 122, 62, "S7", "Gas Seco PSA", S["S7"], "#0369a1")}
  {stream_pill(1458, 125, 134, 62, "S8", "H2 99.99%", S["S8"], "#059669", "#f0fdf4")}
  {stream_pill(830, 344, 142, 62, "S9", "Gas Cola PSA", S["S9"], "#7c3aed", "#faf5ff")}
  {stream_pill(326, 316, 138, 62, "S10", "GN Combust.", S["S10"], "#7c3aed", "#faf5ff")}

  <!-- Leyenda inferior izquierda -->
  <g transform="translate(16, 355)">
    <rect x="0" y="0" width="286" height="62" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>
    <text x="12" y="18" font-size="9.5" font-weight="700" fill="#0f172a" font-family="Segoe UI, Arial, sans-serif">LEYENDA DE LÍNEAS DEL PROCESO</text>
    <line x1="12" y1="32" x2="36" y2="32" stroke="#0369a1" stroke-width="2.6"/><text x="42" y="35" font-size="9" fill="#334155" font-family="Segoe UI, Arial, sans-serif">Gas / Syngas frío</text>
    <line x1="145" y1="32" x2="169" y2="32" stroke="#dc2626" stroke-width="2.6"/><text x="175" y="35" font-size="9" fill="#334155" font-family="Segoe UI, Arial, sans-serif">Syngas alta T / Calor</text>
    <line x1="12" y1="49" x2="36" y2="49" stroke="#059669" stroke-width="2.8"/><text x="42" y="52" font-size="9" fill="#334155" font-family="Segoe UI, Arial, sans-serif">Producto H2 99.99%</text>
    <line x1="145" y1="49" x2="169" y2="49" stroke="#7c3aed" stroke-width="2.6" stroke-dasharray="5,2"/><text x="175" y="52" font-size="9" fill="#334155" font-family="Segoe UI, Arial, sans-serif">Combustible / Cola PSA</text>
  </g>
</svg>
"""
    # Eliminar indentación al inicio de cada línea para evitar bloques de código en Markdown
    return "\n".join(line.strip() for line in svg_raw.splitlines() if line.strip())


# ==============================================================================
# 5. UTILIDADES PARA TABLAS, INSPECTOR DE EQUIPOS Y EXPORTACIÓN EXCEL
# ==============================================================================
def build_in_out_df(
    streams_in: list,
    streams_out: list,
    labels_in: list,
    labels_out: list,
) -> pd.DataFrame:
    """Construye tabla comparativa Entrada vs. Salida por especie (kmol/h y % molar)."""
    rows = []
    for sp in SPECIES:
        row = {"Especie": sp}
        for lbl, s in zip(labels_in, streams_in):
            row[f"{lbl} [kmol/h]"] = round(s["n"][sp], 4)
            row[f"{lbl} [% mol]"] = round(s["y"][sp] * 100.0, 2)
        for lbl, s in zip(labels_out, streams_out):
            row[f"{lbl} [kmol/h]"] = round(s["n"][sp], 4)
            row[f"{lbl} [% mol]"] = round(s["y"][sp] * 100.0, 2)
        rows.append(row)

    # Fila de totales
    tot_row = {"Especie": "TOTAL"}
    for lbl, s in zip(labels_in, streams_in):
        tot_row[f"{lbl} [kmol/h]"] = round(s["F_tot"], 4)
        tot_row[f"{lbl} [% mol]"] = 100.0 if s["F_tot"] > 1e-12 else 0.0
    for lbl, s in zip(labels_out, streams_out):
        tot_row[f"{lbl} [kmol/h]"] = round(s["F_tot"], 4)
        tot_row[f"{lbl} [% mol]"] = 100.0 if s["F_tot"] > 1e-12 else 0.0
    rows.append(tot_row)
    return pd.DataFrame(rows)


def build_global_streams_df(sim: dict) -> pd.DataFrame:
    """Construye la Tabla Global de Corrientes S1 a S10."""
    order = ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10"]
    rows = []
    for key in order:
        s = sim["streams"][key]
        row = {
            "Corriente": f"{s['tag']}: {s['name']}",
            "Fase": "Líquido" if s["phase"] == "liquid_water" else "Gas",
            "T [°C]": round(s["T_C"], 2),
            "P [bar]": round(s["P_bar"], 2),
            "Flujo Molar [kmol/h]": round(s["F_tot"], 3),
            "Flujo Másico [kg/h]": round(s["m_tot_kg_h"], 2),
            "LHV [MJ/h]": round(s["LHV_MJ_h"], 1),
        }
        for sp in SPECIES:
            row[f"y_{sp} [%]"] = round(s["y"][sp] * 100.0, 2)
        rows.append(row)
    return pd.DataFrame(rows)


def generate_excel_bytes(sim: dict, global_df: pd.DataFrame) -> bytes:
    """Genera archivo Excel (.xlsx) multi-hoja con todos los balances y auditoría."""
    output = BytesIO()
    u = sim["units"]
    energy_rows = [
        {"Equipo": "[HDS-101] Desulfurador ZnO", "Calor Q [MJ/h]": u["HDS-101"]["Q_MJ_h"], "Calor Q [kW]": u["HDS-101"]["Q_kW"], "Tipo": "Calentamiento sensible feed"},
        {"Equipo": "[E-101] Precalentador & Mezcla", "Calor Q [MJ/h]": u["E-101"]["Q_MJ_h"], "Calor Q [kW]": u["E-101"]["Q_kW"], "Tipo": "Precalentamiento a 600 °C"},
        {"Equipo": "[R-101] Reformador Primario", "Calor Q [MJ/h]": u["R-101"]["Q_MJ_h"], "Calor Q [kW]": u["R-101"]["Q_kW"], "Tipo": "Carga endotérmica radiante"},
        {"Equipo": "[HTS/LTS] Caldera WHB (S4 -> 350°C)", "Calor Q [MJ/h]": u["HTS-LTS"]["Q_WHB_MJ_h"], "Calor Q [kW]": u["HTS-LTS"]["Q_WHB_kW"], "Tipo": "Recuperación calor sensible"},
        {"Equipo": "[HTS/LTS] Enfriador Inter-etapa (HTS -> 205°C)", "Calor Q [MJ/h]": u["HTS-LTS"]["Q_inter_MJ_h"], "Calor Q [kW]": u["HTS-LTS"]["Q_inter_kW"], "Tipo": "Recuperación calor inter-etapa"},
        {"Equipo": "[V-101] Flash Condensador (40°C)", "Calor Q [MJ/h]": u["V-101"]["Q_MJ_h"], "Calor Q [kW]": u["V-101"]["Q_kW"], "Tipo": "Enfriamiento y condensación"},
        {"Equipo": "[PSA-101] Purificador H2", "Calor Q [MJ/h]": 0.0, "Calor Q [kW]": 0.0, "Tipo": "Adsorción isotérmica"},
        {"Equipo": "[F-101] Horno Radiante (Consumo Combustible LHV)", "Calor Q [MJ/h]": u["F-101"]["Q_horno_MJ_h"], "Calor Q [kW]": u["F-101"]["Q_horno_kW"], "Tipo": "Demanda térmica total horno"},
    ]
    energy_df = pd.DataFrame(energy_rows)

    kpi_df = pd.DataFrame(
        [
            {"Indicador": "Producción de H2 [kmol/h]", "Valor": round(sim["kpis"]["H2_kmol_h"], 3)},
            {"Indicador": "Producción de H2 [kg/h]", "Valor": round(sim["kpis"]["H2_kg_h"], 2)},
            {"Indicador": "Producción de H2 [t/día]", "Valor": round(sim["kpis"]["H2_tpd"], 3)},
            {"Indicador": "Eficiencia Térmica Global LHV [%]", "Valor": round(sim["kpis"]["eta_global_LHV_pct"], 2)},
            {"Indicador": "Conversión de CH4 en R-101 [%]", "Valor": round(sim["kpis"]["conv_CH4_SMR_pct"], 2)},
            {"Indicador": "Conversión global de CO en HTS/LTS [%]", "Valor": round(sim["kpis"]["conv_CO_shift_pct"], 2)},
            {"Indicador": "Carga térmica R-101 [MW]", "Valor": round(sim["kpis"]["Q_R101_MW"], 3)},
            {"Indicador": "Carga térmica Horno F-101 [MW]", "Valor": round(sim["kpis"]["Q_horno_MW"], 3)},
            {"Indicador": "GN Combustible Suplementario S10 [kmol/h]", "Valor": round(sim["kpis"]["F_S10_kmol_h"], 3)},
            {"Indicador": "Emisiones específicas CO2 [kg CO2 / kg H2]", "Valor": round(sim["kpis"]["specific_CO2_kg_per_kgH2"], 2)},
        ]
    )

    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        kpi_df.to_excel(writer, sheet_name="KPIs_Planta", index=False)
        global_df.to_excel(writer, sheet_name="Corrientes_S1_S10", index=False)
        sim["atomic_audit"].to_excel(writer, sheet_name="Auditoria_Atomica", index=False)
        energy_df.to_excel(writer, sheet_name="Balance_Energia", index=False)
    return output.getvalue()


def render_equipment_inspector(eq_id: str, sim: dict):
    """
    Panel Inspector del Equipo Seleccionado con 3 bloques obligatorios:
      A. Descripción Física y Función Operativa
      B. Ecuaciones Termodinámicas y de Equilibrio en Función de T y P (st.latex)
      C. Información de Cálculo en Tiempo Real del Equipo
    """
    S = sim["streams"]
    U = sim["units"]

    titles = {
        "HDS-101": "[HDS-101] Desulfurador de Lecho de Óxido de Zinc (ZnO)",
        "E-101": "[E-101] Precalentador de Carga y Mezclador Vapor/Gas",
        "R-101": "[R-101] Reformador Primario Catalítico (SMR)",
        "HTS-LTS": "[HTS / LTS] Tren de Reactores de Desplazamiento Agua-Gas (Shift)",
        "V-101": "[V-101] Separador Flash y Condensador de Agua de Proceso",
        "PSA-101": "[PSA-101] Unidad de Purificación de Hidrógeno por Adsorción (PSA)",
        "F-101": "[F-101] Horno Radiante del Reformador y Balance de Combustión",
    }

    with st.container(border=True):
        st.markdown(f'<span class="section-badge">INSPECTOR DE EQUIPO ACTIVO</span>', unsafe_allow_html=True)
        st.subheader(titles[eq_id])

        # ----------------------------------------------------------------------
        # 1. HDS-101
        # ----------------------------------------------------------------------
        if eq_id == "HDS-101":
            u = U["HDS-101"]
            colA, colB = st.columns([1.05, 1.15])
            with colA:
                st.markdown("#### A. Descripción Física y Función Operativa")
                st.markdown(
                    """
                    El **Desulfurador `[HDS-101]`** protege al catalizador de níquel del reformador primario (`R-101`)
                    y al catalizador de cobre de `LTS`, los cuales sufren envenenamiento irreversible incluso con
                    concentraciones de azufre superiores a `0.1 ppmv` `[5]`.

                    - **Etapa 1 (Hidrogenólisis):** Catalizador `CoMo/Al2O3` o `NiMo/Al2O3` convierte mercaptanos
                      y compuestos orgánicos de azufre (`R-SH`) en $\\text{H}_2\\text{S}$ usando una pequeña corriente
                      de $\\text{H}_2$ reciclado `[5, 6]`.
                    - **Etapa 2 (Quimisorción):** Lecho fijo adsorbente de **`ZnO`** retiene $\\text{H}_2\\text{S}$
                      formando $\\text{ZnS}$ sólido a **370 °C** `[5, 6]`.
                    - **Condiciones operativas:** $T_{\\text{in}} = 25\\,^\\circ\\text{C} \\rightarrow T_{\\text{out}} = 370\\,^\\circ\\text{C}$,
                      $\\Delta P = 0.5\\text{ bar}$ `[6]`. Dado que el azufre se halla en trazas (ppmv), los flujos
                      molares de las 8 especies mayoritarias se conservan íntegros.
                    """
                )
            with colB:
                st.markdown("#### B. Ecuaciones Termodinámicas y de Equilibrio ($T, P$)")
                st.latex(r"\text{R-SH} + \text{H}_2 \xrightarrow{\text{CoMo/Al}_2\text{O}_3} \text{R-H} + \text{H}_2\text{S} \quad [5]")
                st.latex(r"\text{ZnO}_{(s)} + \text{H}_2\text{S}_{(g)} \rightleftharpoons \text{ZnS}_{(s)} + \text{H}_2\text{O}_{(g)} \quad (T \approx 370\,^\circ\text{C})\; [5]")
                st.latex(
                    r"\dot{Q}_{\text{HDS-101}}(T) = \sum_{i=1}^{8} F_{i,\text{S1}} \int_{T_{\text{S1}}}^{T_{\text{HDS}}} \left(A_i + B_i T + C_i T^2 + D_i T^3\right)\,dT \quad [7]"
                )

            st.divider()
            st.markdown("#### C. Información de Cálculo en Tiempo Real del Equipo")
            m1, m2, m3, m4 = st.columns(4)
            m1.metric("Temperatura Entrada → Salida", f"{u['T_in']:.1f} → {u['T_out']:.1f} °C")
            m2.metric("Presión Entrada → Salida", f"{u['P_in']:.1f} → {u['P_out']:.1f} bar")
            m3.metric("Calor Sensible Q_HDS", f"{u['Q_MJ_h']:,.1f} MJ/h", f"{u['Q_kW']:,.1f} kW")
            m4.metric("Remoción de Azufre (H2S)", "> 99.9%", "Salida < 0.1 ppmv [5]")

            df_io = build_in_out_df([S["S1"]], [S["S1_HDS"]], ["Entrada S1"], ["Salida S1'"])
            st.dataframe(df_io, use_container_width=True, hide_index=True)

        # ----------------------------------------------------------------------
        # 2. E-101
        # ----------------------------------------------------------------------
        elif eq_id == "E-101":
            u = U["E-101"]
            colA, colB = st.columns([1.05, 1.15])
            with colA:
                st.markdown("#### A. Descripción Física y Función Operativa")
                st.markdown(
                    """
                    El módulo **`[E-101]` Precalentador & Mezcla** combina el gas natural desulfurado (`S1'`, `370 °C`)
                    con vapor de proceso sobrecalentado (`S2`, `350 °C`) en la relación molar Vapor/Carbono (`S/C`)
                    especificada, y precalienta la mezcla en los serpentines de la sección convectiva del horno
                    hasta **600 °C** antes de ingresar a los tubos catalíticos del reformador `[3, 4, 6]`.

                    - **Función clave de la relación `S/C`:** Un exceso estequiométrico de vapor (`S/C = 2.5–4.0`)
                      es imprescindible para suprimir la deposición de coque (reacción de Boudouard y craqueo de metano)
                      sobre el catalizador de níquel en `R-101` `[2, 5]`.
                    - **Equipo sin reacción química:** Intercambiador gas-gas en contracorriente + cámara de mezcla
                      con $\\Delta P = 1.0\\text{ bar}$ `[4, 6]`.
                    """
                )
            with colB:
                st.markdown("#### B. Ecuaciones Termodinámicas y de Balance ($T, P$)")
                st.latex(
                    r"F_{\text{H}_2\text{O,S2}} = \left(\frac{S}{C}\right) \cdot \left(F_{\text{CH}_4} + 2 F_{\text{C}_2\text{H}_6} + 3 F_{\text{C}_3\text{H}_8}\right)_{\text{S1}} \quad [2, 5]"
                )
                st.latex(r"F_{i,\text{S3}} = F_{i,\text{S1'}} + F_{i,\text{S2}} \quad \forall i \in \{1\dots 8\}")
                st.latex(
                    r"\dot{Q}_{\text{E-101}}(T) = \dot{H}_{\text{S3}}(600\,^\circ\text{C}) - \left[\dot{H}_{\text{S1'}}(370\,^\circ\text{C}) + \dot{H}_{\text{S2}}(350\,^\circ\text{C})\right] \quad [3, 7]"
                )

            st.divider()
            st.markdown("#### C. Información de Cálculo en Tiempo Real del Equipo")
            m1, m2, m3, m4 = st.columns(4)
            m1.metric("Carbono Hidrocarburo (S1)", f"{u['C_hc_S1']:.2f} kmol C/h")
            m2.metric("Vapor Suministrado (S2)", f"{u['F_steam']:.2f} kmol/h", f"S/C = {u['SC']:.2f} [2]")
            m3.metric("Temperatura / Presión S3", f"{u['T_out']:.1f} °C", f"{u['P_out']:.1f} bar")
            m4.metric("Calor Transferido Q_E101", f"{u['Q_MJ_h']:,.1f} MJ/h", f"{u['Q_kW']:,.1f} kW")

            df_io = build_in_out_df(
                [S["S1_HDS"], S["S2"]], [S["S3"]], ["Ent. S1'", "Ent. S2"], ["Salida S3"]
            )
            st.dataframe(df_io, use_container_width=True, hide_index=True)

        # ----------------------------------------------------------------------
        # 3. R-101
        # ----------------------------------------------------------------------
        elif eq_id == "R-101":
            u = U["R-101"]
            colA, colB = st.columns([1.0, 1.2])
            with colA:
                st.markdown("#### A. Descripción Física y Función Operativa")
                st.markdown(
                    """
                    El **Reformador Primario `[R-101]`** es el corazón de la planta SMR. Consiste en un haz de tubos
                    verticales de aleación refractaria (`HK-40` / `HP-Nb`) empacados con catalizador comercial
                    **`Ni/α-Al2O3`** (12–20% peso de Ni en anillos Raschig multi-orificio) alojados dentro de la
                    cámara radiante del horno `[2, 5]`.

                    - **Termodinámica crítica:** La reacción de reformado (SMR) es fuertemente **endotérmica**
                      ($\\Delta H^\\circ_{298} = +206.2\\text{ kJ/mol}$) y genera expansión molar ($2 \\to 4\\text{ mol}$),
                      por lo que se favorece a **altas temperaturas** (`700–950 °C` `[3]`) y **bajas presiones**
                      (aunque industrialmente se opera a `15–40 bar` `[4]` para evitar compresión costosa de $\\text{H}_2$).
                    - **Craqueo de hidrocarburos $\\text{C}_2^+$:** Etano y propano se convierten irreversiblemente
                      al 100% en las zonas iniciales del lecho `[2]`.
                    - **Aproximación al equilibrio:** $\\Delta T_{\\text{app,SMR}}$ modela la desviación finita respecto
                      al equilibrio termodinámico por limitaciones cinéticas y de transferencia de calor `[5]`.
                    """
                )
            with colB:
                st.markdown("#### B. Ecuaciones Termodinámicas y de Equilibrio ($T, P$)")
                st.latex(
                    r"\text{Craqueo irreversible } \text{C}_2^+: \quad \text{C}_n\text{H}_{2n+2} + n\text{H}_2\text{O} \longrightarrow n\text{CO} + (2n+1)\text{H}_2 \quad [2]"
                )
                st.latex(
                    r"\text{(R1) SMR: } \text{CH}_4 + \text{H}_2\text{O} \rightleftharpoons \text{CO} + 3\text{H}_2, \quad K_{p1}(T_{\text{eq}}) = \exp\!\left(\frac{-26830}{T_{\text{eq}}} + 30.114\right) = \frac{y_{\text{CO}}\,y_{\text{H}_2}^3}{y_{\text{CH}_4}\,y_{\text{H}_2\text{O}}}\,P^2 \quad [\text{bar}^2]\; [1]"
                )
                st.latex(
                    r"T_{\text{eq,SMR}} = (T_{\text{SMR}} - \Delta T_{\text{app,SMR}}) + 273.15\;[\text{K}] \quad [1, 5]"
                )
                st.latex(
                    r"\text{(R2) WGS: } \text{CO} + \text{H}_2\text{O} \rightleftharpoons \text{CO}_2 + \text{H}_2, \quad K_{p2}(T) = \exp\!\left(\frac{4400}{T} - 4.036\right) = \frac{y_{\text{CO}_2}\,y_{\text{H}_2}}{y_{\text{CO}}\,y_{\text{H}_2\text{O}}} \quad [1]"
                )
                st.latex(
                    r"\dot{Q}_{\text{R-101}}(T) = \sum_{i} F_{i,\text{S4}}\,h_i(T_{\text{SMR}}) - \sum_{i} F_{i,\text{S3}}\,h_i(600\,^\circ\text{C}) \quad [7]"
                )

            st.divider()
            st.markdown("#### C. Información de Cálculo en Tiempo Real del Equipo")
            m1, m2, m3, m4, m5 = st.columns(5)
            m1.metric("Conversión CH4", f"{u['conv_CH4_pct']:.2f} %", f"C_HC total: {u['conv_C_hc_pct']:.2f}%")
            m2.metric("Kp1 (T_eq SMR)", f"{u['Kp1']:.2f} bar²", f"T_eq = {u['T_eq_SMR_C']:.1f} °C")
            m3.metric("Kp2 (T_SMR)", f"{u['Kp2']:.4f}", f"T_out = {u['T_out']:.1f} °C")
            m4.metric("Calor Endotérmico Q_R101", f"{u['Q_MJ_h']:,.1f} MJ/h", f"{u['Q_kW']:,.1f} kW")
            m5.metric("Expansión Molar", f"{S['S3']['F_tot']:.1f} → {S['S4']['F_tot']:.1f}", "kmol/h")

            df_io = build_in_out_df([S["S3"]], [S["S4"]], ["Entrada S3"], ["Salida S4"])
            st.dataframe(df_io, use_container_width=True, hide_index=True)

        # ----------------------------------------------------------------------
        # 4. HTS / LTS
        # ----------------------------------------------------------------------
        elif eq_id == "HTS-LTS":
            u = U["HTS-LTS"]
            hts = u["HTS"]
            lts = u["LTS"]
            colA, colB = st.columns([1.0, 1.2])
            with colA:
                st.markdown("#### A. Descripción Física y Función Operativa")
                st.markdown(
                    """
                    El tren de **Reactores Shift `[HTS / LTS]`** maximiza la producción de $\\text{H}_2$ convirtiendo
                    el monóxido de carbono (`CO`) remanente del reformador mediante la reacción **exotérmica**
                    Water-Gas Shift ($\\Delta H^\\circ_{298} = -41.15\\text{ kJ/mol}$) en dos etapas adiabáticas con
                    enfriamiento intermedio `[5, 6]`:

                    1. **Caldera de Calor Residual (WHB):** Enfría `S4` desde $T_{\\text{SMR}}$ hasta **350 °C**
                       generando vapor de alta presión `[6]`.
                    2. **HTS (High-Temperature Shift):** Catalizador **`Fe2O3/Cr2O3`** (óxido de hierro promovido con cromo),
                       opera adiabáticamente desde **350 °C**, ofreciendo alta cinética para reducir el grueso del CO `[5, 6]`.
                    3. **Enfriador Inter-etapa:** Reduce la temperatura a **205 °C** `[6]`.
                    4. **LTS (Low-Temperature Shift):** Catalizador **`Cu/ZnO/Al2O3`** (alta actividad a baja T),
                       desplaza el equilibrio termodinámico hacia la derecha dejando el deslizamiento de CO por debajo
                       del `0.5%` en base seca `[5, 6]`.
                    """
                )
            with colB:
                st.markdown("#### B. Ecuaciones Termodinámicas y de Equilibrio ($T, P$)")
                st.latex(
                    r"\text{CO} + \text{H}_2\text{O} \rightleftharpoons \text{CO}_2 + \text{H}_2 \qquad (\Delta H^\circ_{298} = -41.15\;\text{kJ/mol})\; [7]"
                )
                st.latex(
                    r"K_{p2}(T_{\text{eq}}) = \exp\!\left(\frac{4400}{T_{\text{eq}}} - 4.036\right) = \frac{n_{\text{CO}_2}\,n_{\text{H}_2}}{n_{\text{CO}}\,n_{\text{H}_2\text{O}}} \quad (\text{independiente de } P)\; [1]"
                )
                st.latex(
                    r"T_{\text{eq,Shift}} = (T_{\text{out}} + \Delta T_{\text{app}}) + 273.15\;[\text{K}] \quad (\text{exotérmica: } T_{\text{eq}} > T_{\text{out}})\; [5]"
                )
                st.latex(
                    r"\text{Balance Adiabático (HTS y LTS): } \sum_{i} F_{i,\text{out}}\,h_i(T_{\text{out}}) = \sum_{i} F_{i,\text{in}}\,h_i(T_{\text{in}}) \quad [6, 7]"
                )

            st.divider()
            st.markdown("#### C. Información de Cálculo en Tiempo Real del Equipo")
            m1, m2, m3, m4, m5 = st.columns(5)
            m1.metric("HTS: T_in → T_out", f"350.0 → {hts['T_out_C']:.1f} °C", f"X_CO = {hts['conv_CO_pct']:.1f}% | Kp2={hts['Kp2']:.2f}")
            m2.metric("LTS: T_in → T_out", f"205.0 → {lts['T_out_C']:.1f} °C", f"X_CO = {lts['conv_CO_pct']:.1f}% | Kp2={lts['Kp2']:.1f}")
            m3.metric("Conversión Global CO", f"{u['conv_CO_total_pct']:.2f} %", f"CO sal.: {S['S5']['y']['CO']*100:.2f}% mol")
            m4.metric("Calor Recuperado WHB", f"{u['Q_WHB_MJ_h']:,.1f} MJ/h", f"{u['Q_WHB_kW']:,.1f} kW")
            m5.metric("Enfriamiento Inter-etapa", f"{u['Q_inter_MJ_h']:,.1f} MJ/h", f"{u['Q_inter_kW']:,.1f} kW")

            df_io = build_in_out_df(
                [S["S4"]],
                [S["S4_HTS"], S["S5"]],
                ["Ent. S4 (350°C)"],
                [f"Salida HTS ({hts['T_out_C']:.0f}°C)", f"Salida S5 ({lts['T_out_C']:.0f}°C)"],
            )
            st.dataframe(df_io, use_container_width=True, hide_index=True)

        # ----------------------------------------------------------------------
        # 5. V-101
        # ----------------------------------------------------------------------
        elif eq_id == "V-101":
            u = U["V-101"]
            colA, colB = st.columns([1.0, 1.2])
            with colA:
                st.markdown("#### A. Descripción Física y Función Operativa")
                st.markdown(
                    """
                    El **Flash Condensador `[V-101]`** enfría el gas de síntesis proveniente de `LTS` (`S5`) hasta
                    **40 °C** y separa por gravedad (con malla demister interna) el agua condensada de proceso
                    (`S6`, reciclable hacia la caldera de vapor tras desgasificación) del gas seco enriquecido en
                    $\\text{H}_2$ (`S7`) antes de la adsorción PSA `[4, 6]`.

                    - **Por qué es crítico condensar a 40 °C:** Los lechos adsorbentes de la unidad `PSA-101`
                      requieren baja humedad relativa para evitar saturación prematura de la alúmina activada y
                      maximizar la capacidad de captura de $\\text{CO}_2$, $\\text{CH}_4$ y $\\text{CO}$ `[6]`.
                    - **Presión de operación:** $P_{\\text{flash}} = P_{\\text{S5}} - 0.5\\text{ bar}$ `[4, 6]`.
                    """
                )
            with colB:
                st.markdown("#### B. Ecuaciones Termodinámicas y Equilibrio Vapor-Líquido ($T, P$)")
                st.latex(
                    r"\log_{10}\!\left(P_{\text{sat,H}_2\text{O}}\;[\text{bar}]\right) = 5.20389 - \frac{1733.926}{T[\text{K}] - 39.485} \quad \text{(Antoine, NIST)}\; [7]"
                )
                st.latex(
                    r"y_{\text{H}_2\text{O,S7}} = \frac{P_{\text{sat,H}_2\text{O}}(T_{\text{flash}})}{P_{\text{flash}}} \quad \text{(Ley de Raoult para agua pura)}\; [7]"
                )
                st.latex(
                    r"F_{\text{H}_2\text{O,S7}} = F_{\text{seco,S5}} \cdot \frac{y_{\text{H}_2\text{O,S7}}}{1 - y_{\text{H}_2\text{O,S7}}}, \qquad F_{\text{H}_2\text{O,S6}} = F_{\text{H}_2\text{O,S5}} - F_{\text{H}_2\text{O,S7}}"
                )
                st.latex(
                    r"\dot{Q}_{\text{V-101}} = \dot{H}_{\text{S7}}^{(g)}(40\,^\circ\text{C}) + \dot{H}_{\text{S6}}^{(l)}(40\,^\circ\text{C}) - \dot{H}_{\text{S5}}^{(g)}(T_{\text{S5}}) \quad [7]"
                )

            st.divider()
            st.markdown("#### C. Información de Cálculo en Tiempo Real del Equipo")
            m1, m2, m3, m4 = st.columns(4)
            m1.metric("P_sat H2O (40 °C)", f"{u['P_sat_bar']:.4f} bar", f"y_H2O en S7 = {u['y_H2O_sat']*100:.3f}%")
            m2.metric("Agua Condensada (S6)", f"{S['S6']['F_tot']:.2f} kmol/h", f"{u['cond_frac_pct']:.2f}% del agua en S5")
            m3.metric("Flujo Gas Seco (S7)", f"{S['S7']['F_tot']:.2f} kmol/h", f"H2 en S7 = {S['S7']['y']['H2']*100:.2f}%")
            m4.metric("Calor Removido Q_V101", f"{u['Q_MJ_h']:,.1f} MJ/h", f"{u['Q_kW']:,.1f} kW")

            df_io = build_in_out_df(
                [S["S5"]], [S["S6"], S["S7"]], ["Entrada S5"], ["Cond. S6 (liq)", "Gas Seco S7"]
            )
            st.dataframe(df_io, use_container_width=True, hide_index=True)

        # ----------------------------------------------------------------------
        # 6. PSA-101
        # ----------------------------------------------------------------------
        elif eq_id == "PSA-101":
            u = U["PSA-101"]
            colA, colB = st.columns([1.0, 1.2])
            with colA:
                st.markdown("#### A. Descripción Física y Función Operativa")
                st.markdown(
                    """
                    La unidad **`[PSA-101]` (Pressure Swing Adsorption)** opera mediante ciclos secuenciales
                    automatizados (adsorción a alta presión, ecualización, despresurización, purga y represurización)
                    en múltiples columnas (típicamente 8–12 lechos) empacadas en capas con **alúmina activada**
                    (remoción de humedad), **carbón activado** (captura de $\\text{CO}_2$ y $\\text{CH}_4$) y
                    **zeolitas tamiz molecular 5A/13X** (captura de $\\text{CO}$ y $\\text{N}_2$) `[3, 6]`.

                    - **Producto Principal (`S8`):** Hidrógeno grado refinería/celda de combustible (**99.99% pureza**)
                      a alta presión ($P_{\\text{S8}} = P_{\\text{S7}} - 1.0\\text{ bar}$) `[6]`.
                    - **Gas de Cola (`S9`):** Desorbido a baja presión (`1.3 bar`), contiene el $\\text{H}_2$ no
                      recuperado junto con el 100% de $\\text{CH}_4$, $\\text{CO}$, $\\text{CO}_2$ y $\\text{N}_2$,
                      y se envía directamente a los quemadores del horno `[F-101]` `[3, 4, 6]`.
                    """
                )
            with colB:
                st.markdown("#### B. Ecuaciones de Separación y Balance de Masa ($T, P$)")
                st.latex(
                    r"F_{\text{H}_2,\text{S8}} = \eta_{\text{PSA}} \cdot F_{\text{H}_2,\text{S7}}, \qquad F_{i,\text{S8}} = 0 \;\;\forall i \neq \text{H}_2 \quad [3, 6]"
                )
                st.latex(
                    r"F_{\text{H}_2,\text{S9}} = (1 - \eta_{\text{PSA}}) \cdot F_{\text{H}_2,\text{S7}}, \qquad F_{i,\text{S9}} = F_{i,\text{S7}} \;\;\forall i \neq \text{H}_2 \quad [6]"
                )
                st.latex(
                    r"T_{\text{S8}} = T_{\text{S9}} = T_{\text{S7}} = 40\,^\circ\text{C}, \qquad \dot{Q}_{\text{PSA-101}} \approx 0 \quad (\text{proceso isotérmico})\; [6]"
                )

            st.divider()
            st.markdown("#### C. Información de Cálculo en Tiempo Real del Equipo")
            m1, m2, m3, m4 = st.columns(4)
            m1.metric("Recuperación H2 (η_PSA)", f"{u['eta_PSA']*100:.1f} %", "Rango industrial 75–92% [3, 6]")
            m2.metric("H2 Producto (S8)", f"{S['S8']['F_tot']:.2f} kmol/h", f"{S['S8']['m_tot_kg_h']:.1f} kg/h @ {u['P_H2']:.1f} bar")
            m3.metric("Gas Cola a Horno (S9)", f"{S['S9']['F_tot']:.2f} kmol/h", f"LHV = {S['S9']['LHV_MJ_h']:,.0f} MJ/h")
            m4.metric("Calor Transferido Q_PSA", "0.0 MJ/h", "0.0 kW (Isotérmico)")

            df_io = build_in_out_df(
                [S["S7"]], [S["S8"], S["S9"]], ["Entrada S7"], ["H2 Prod. S8", "Gas Cola S9"]
            )
            st.dataframe(df_io, use_container_width=True, hide_index=True)

        # ----------------------------------------------------------------------
        # 7. F-101
        # ----------------------------------------------------------------------
        elif eq_id == "F-101":
            u = U["F-101"]
            colA, colB = st.columns([1.0, 1.2])
            with colA:
                st.markdown("#### A. Descripción Física y Función Operativa")
                st.markdown(
                    """
                    El **Horno Radiante `[F-101]`** suministra el elevado calor endotérmico requerido por los tubos
                    del reformador primario (`R-101`) mediante quemadores de fuego superior o lateral operando con
                    **15% de exceso de aire** `[4]`.

                    - **Integración energética interna:** Quema prioritariamente el **100% del Gas de Cola PSA (`S9`)**
                      (rico en $\\text{CH}_4$ no convertido, $\\text{CO}$ y $\\text{H}_2$ residual), complementando
                      únicamente el déficit energético con **Gas Natural Combustible fresco (`S10`)** `[4, 6]`.
                    - **Eficiencia Radiante ($\\eta_{\\text{rad}}$):** Aproximadamente el **54%** del poder calorífico
                      inferior (LHV) del combustible se transfiere por radiación directa hacia los tubos de `R-101` `[4]`;
                      el calor remanente en los gases de combustión (~950–1050 °C) alimenta la **sección convectiva**
                      para precalentar carga (`E-101`), aire de combustión y generar vapor de proceso `[4, 6]`.
                    """
                )
            with colB:
                st.markdown("#### B. Ecuaciones de Cierre Energético y Combustión ($T, P$)")
                st.latex(
                    r"\dot{Q}_{\text{horno}} = \frac{\dot{Q}_{\text{R-101}}}{\eta_{\text{rad}}} \quad [4]"
                )
                st.latex(
                    r"\dot{Q}_{\text{LHV,S9}} = \sum_{i} F_{i,\text{S9}} \cdot \text{LHV}_i \quad [7]"
                )
                st.latex(
                    r"F_{\text{S10}} = \frac{\max\!\left(0,\; \dot{Q}_{\text{horno}} - \dot{Q}_{\text{LHV,S9}}\right)}{\sum_{i} y_{i,\text{GN}} \cdot \text{LHV}_i} \quad [4, 7]"
                )
                st.latex(
                    r"\text{Combustión completa (15\% exceso aire): } \text{C}_a\text{H}_b + \left(a + \frac{b}{4}\right)\text{O}_2 \longrightarrow a\text{CO}_2 + \frac{b}{2}\text{H}_2\text{O} \quad [4]"
                )

            st.divider()
            st.markdown("#### C. Información de Cálculo en Tiempo Real del Equipo")
            m1, m2, m3, m4, m5 = st.columns(5)
            m1.metric("Demanda Radiante Q_R101", f"{u['Q_R101_MJ_h']:,.0f} MJ/h", f"{u['Q_R101_kW']:,.1f} kW")
            m2.metric("Calor Total Horno (LHV)", f"{u['Q_horno_MJ_h']:,.0f} MJ/h", f"{u['Q_horno_kW']:,.1f} kW (η={u['eta_rad']*100:.0f}%)")
            m3.metric("Aporte Gas Cola (S9)", f"{u['Q_LHV_S9_MJ_h']:,.0f} MJ/h", f"{u['frac_S9_pct']:.1f}% de la demanda")
            m4.metric("GN Suplementario (S10)", f"{S['S10']['F_tot']:.2f} kmol/h", f"{u['Q_trim_MJ_h']:,.0f} MJ/h")
            m5.metric("Calor a Sec. Convectiva", f"{u['Q_convectiva_MJ_h']:,.0f} MJ/h", f"{u['Q_convectiva_kW']:,.1f} kW")

            if u["Q_exceso_S9_MJ_h"] > 1.0:
                st.info(
                    f"A estas condiciones operativas, el Gas Cola PSA (S9) cubre el 100% de la carga del horno "
                    f"y presenta un excedente energético de **{u['Q_exceso_S9_MJ_h']:,.1f} MJ/h** aprovechable en caldera auxiliar."
                )

            # Tabla de combustibles alimentados + gases de combustión (Flue Gas)
            col_f1, col_f2 = st.columns([1.25, 1.0])
            with col_f1:
                st.markdown("**Combustibles Alimentados al Horno (`S9` + `S10`)**")
                df_fuel = build_in_out_df([S["S9"], S["S10"]], [], ["Cola PSA S9", "GN Comb. S10"], [])
                st.dataframe(df_fuel, use_container_width=True, hide_index=True)
            with col_f2:
                st.markdown("**Gases de Combustión (Chimenea, 15% Exceso Aire)** `[4]`")
                flue_tot = sum(u["n_flue"].values())
                flue_df = pd.DataFrame(
                    [
                        {
                            "Especie": sp,
                            "Flujo [kmol/h]": round(val, 3),
                            "Composición [% mol]": round(val / flue_tot * 100.0, 2) if flue_tot > 0 else 0.0,
                        }
                        for sp, val in u["n_flue"].items()
                    ]
                    + [
                        {
                            "Especie": "TOTAL FLUE GAS",
                            "Flujo [kmol/h]": round(flue_tot, 3),
                            "Composición [% mol]": 100.0,
                        }
                    ]
                )
                st.dataframe(flue_df, use_container_width=True, hide_index=True)
                st.caption(
                    f"Aire suministrado: {u['O2_air'] + u['N2_air']:.1f} kmol/h | "
                    f"Emisión específica: **{sim['kpis']['specific_CO2_kg_per_kgH2']:.2f} kg CO₂ / kg H₂**"
                )


# ==============================================================================
# 6. CURVAS DE SENSIBILIDAD EN PLOTLY (BARRIDO DE T Y P EN R-101)
# ==============================================================================
@st.cache_data(show_spinner=False)
def compute_sensitivity_curves(
    n_S3_tuple: tuple,
    T_SMR_curr: float,
    P_SMR_curr: float,
    dT_app_SMR: float,
):
    """Calcula curvas paramétricas del efluente de R-101 variando T (650–950 °C) y P (10–45 bar)."""
    n_S3 = dict(n_S3_tuple)
    T_grid = np.linspace(650.0, 950.0, 31)
    P_grid = np.linspace(10.0, 45.0, 36)

    def sweep(grid, mode):
        data = {sp: [] for sp in ["H2", "CO", "CO2", "CH4", "H2O"]}
        conv = []
        for val in grid:
            T_eval = val if mode == "T" else T_SMR_curr
            P_eval = P_SMR_curr if mode == "T" else val
            res = solve_reformer_r101(n_S3, T_eval, P_eval, dT_app_SMR)
            n_tot = res["n_tot_out"]
            for sp in data:
                data[sp].append(res["n_out"][sp] / n_tot * 100.0)
            conv.append(res["conv_CH4_pct"])
        return data, conv

    data_T, conv_T = sweep(T_grid, "T")
    data_P, conv_P = sweep(P_grid, "P")
    return T_grid, data_T, conv_T, P_grid, data_P, conv_P


def render_sensitivity_plots(sim: dict, params: dict):
    """Renderiza gráficas interactivas Plotly del efecto de T y P sobre el equilibrio de R-101."""
    n_S3_tuple = tuple(sorted(sim["streams"]["S3"]["n"].items()))
    T_grid, data_T, conv_T, P_grid, data_P, conv_P = compute_sensitivity_curves(
        n_S3_tuple, params["T_SMR"], params["P_SMR"], params["dT_app_SMR"]
    )

    colors = {
        "H2": "#059669",
        "H2O": "#0284c7",
        "CO": "#dc2626",
        "CO2": "#d97706",
        "CH4": "#7c3aed",
    }

    fig = make_subplots(
        rows=1,
        cols=2,
        specs=[[{"secondary_y": True}, {"secondary_y": True}]],
        subplot_titles=(
            f"Sensibilidad a Temperatura en R-101 (P = {params['P_SMR']:.1f} bar)",
            f"Sensibilidad a Presión en R-101 (T = {params['T_SMR']:.0f} °C)",
        ),
        horizontal_spacing=0.11,
    )

    # Subplot 1: Barrido de Temperatura
    for sp, vals in data_T.items():
        fig.add_trace(
            go.Scatter(
                x=T_grid,
                y=vals,
                name=f"y_{sp} [% mol]",
                legendgroup=sp,
                mode="lines",
                line=dict(color=colors[sp], width=2.4),
            ),
            row=1,
            col=1,
            secondary_y=False,
        )
    fig.add_trace(
        go.Scatter(
            x=T_grid,
            y=conv_T,
            name="Conversión CH4 [%]",
            legendgroup="conv",
            mode="lines",
            line=dict(color="#0f172a", width=2.6, dash="dash"),
        ),
        row=1,
        col=1,
        secondary_y=True,
    )
    fig.add_vline(
        x=params["T_SMR"],
        line_dash="dot",
        line_color="#0284c7",
        annotation_text=f"T actual = {params['T_SMR']:.0f}°C",
        annotation_position="top left",
        row=1,
        col=1,
    )

    # Subplot 2: Barrido de Presión
    for sp, vals in data_P.items():
        fig.add_trace(
            go.Scatter(
                x=P_grid,
                y=vals,
                name=f"y_{sp} [% mol]",
                legendgroup=sp,
                showlegend=False,
                mode="lines",
                line=dict(color=colors[sp], width=2.4),
            ),
            row=1,
            col=2,
            secondary_y=False,
        )
    fig.add_trace(
        go.Scatter(
            x=P_grid,
            y=conv_P,
            name="Conversión CH4 [%]",
            legendgroup="conv",
            showlegend=False,
            mode="lines",
            line=dict(color="#0f172a", width=2.6, dash="dash"),
        ),
        row=1,
        col=2,
        secondary_y=True,
    )
    fig.add_vline(
        x=params["P_SMR"],
        line_dash="dot",
        line_color="#0284c7",
        annotation_text=f"P actual = {params['P_SMR']:.1f} bar",
        annotation_position="top right",
        row=1,
        col=2,
    )

    fig.update_xaxes(title_text="Temperatura de salida R-101 [°C]", row=1, col=1)
    fig.update_xaxes(title_text="Presión de salida R-101 [bar]", row=1, col=2)
    fig.update_yaxes(title_text="Composición molar efluente S4 [% mol]", range=[0, 65], row=1, col=1, secondary_y=False)
    fig.update_yaxes(title_text="Conversión de CH4 [%]", range=[0, 105], row=1, col=1, secondary_y=True)
    fig.update_yaxes(title_text="Composición molar efluente S4 [% mol]", range=[0, 65], row=1, col=2, secondary_y=False)
    fig.update_yaxes(title_text="Conversión de CH4 [%]", range=[0, 105], row=1, col=2, secondary_y=True)

    fig.update_layout(
        height=470,
        template="plotly_white",
        hovermode="x unified",
        legend=dict(orientation="h", yanchor="bottom", y=-0.26, xanchor="center", x=0.5),
        margin=dict(l=45, r=45, t=55, b=85),
    )
    st.plotly_chart(fig, use_container_width=True)
    st.caption(
        "Interpretación termodinámica (Le Chatelier `[1, 2]`): Aumentar $T_{\\text{SMR}}$ incrementa drásticamente "
        "$K_{p1}(T)$ (reacción endotérmica), elevando la conversión de $\\text{CH}_4$ y la producción de $\\text{H}_2$/$\\text{CO}$. "
        "Aumentar $P_{\\text{SMR}}$ penaliza el equilibrio por el término $P^2$ ($2 \\to 4\\text{ mol}$), reduciendo la conversión de metano."
    )


# ==============================================================================
# 7. APLICACIÓN PRINCIPAL STREAMLIT
# ==============================================================================
def main():
    # Inicialización de estado para el equipo seleccionado en el PFD
    if "equipo_seleccionado" not in st.session_state:
        st.session_state["equipo_seleccionado"] = "R-101"

    # --------------------------------------------------------------------------
    # PANEL LATERAL (SIDEBAR) — VARIABLES INDEPENDIENTES (GRADOS DE LIBERTAD)
    # --------------------------------------------------------------------------
    with st.sidebar:
        st.title("⚙️ Variables de Proceso")
        st.caption("Grados de libertad independientes con sustento bibliográfico `[1]`–`[7]`.")

        st.subheader("1. Alimentación de Gas Natural (`S1`)")
        F_GN = st.number_input(
            "Flujo molar Gas Natural fresco F_GN [kmol/h]",
            min_value=10.0,
            max_value=5000.0,
            value=100.0,
            step=10.0,
            help="Sustento: [6] Base de cálculo molar industrial escalable para planta SMR (DOE/NETL-2022/3241).",
        )

        with st.expander("Composición molar Gas Natural [6]", expanded=True):
            y_CH4 = st.number_input(
                "y_CH4 (Metano)",
                min_value=0.500,
                max_value=1.000,
                value=0.931,
                step=0.005,
                format="%.3f",
                help="Sustento: [6] DOE/NETL-2022/3241, Tabla 3-1 (Composición estándar Gas Natural EE. UU.: 93.1% mol CH4).",
            )
            y_C2H6 = st.number_input(
                "y_C2H6 (Etano)",
                min_value=0.000,
                max_value=0.200,
                value=0.032,
                step=0.002,
                format="%.3f",
                help="Sustento: [6] DOE/NETL-2022/3241, Tabla 3-1 (3.2% mol C2H6).",
            )
            y_C3H8 = st.number_input(
                "y_C3H8 (Propano)",
                min_value=0.000,
                max_value=0.100,
                value=0.007,
                step=0.001,
                format="%.3f",
                help="Sustento: [6] DOE/NETL-2022/3241, Tabla 3-1 (0.7% mol C3H8).",
            )
            y_CO2 = st.number_input(
                "y_CO2 (Dióxido de carbono)",
                min_value=0.000,
                max_value=0.150,
                value=0.010,
                step=0.002,
                format="%.3f",
                help="Sustento: [6] DOE/NETL-2022/3241, Tabla 3-1 (1.0% mol CO2).",
            )
            y_N2 = round(1.0 - (y_CH4 + y_C2H6 + y_C3H8 + y_CO2), 6)
            if y_N2 < 0:
                st.error(
                    f"La suma de fracciones molares supera 1.000 (y_N2 = {y_N2:.4f}). "
                    "Ajuste la composición para que Σy ≤ 1.0."
                )
                st.stop()
            st.metric(
                "y_N2 (Calculado automáticamente)",
                f"{y_N2:.3f}",
                help="Sustento: [6] DOE/NETL-2022/3241, Tabla 3-1 (cierre por diferencia: 1 - Σy = 0.020).",
            )

        st.subheader("2. Operación del Reformador (`R-101`)")
        SC = st.slider(
            "Relación molar Vapor/Carbono (S/C)",
            min_value=2.5,
            max_value=4.0,
            value=3.0,
            step=0.1,
            help="Sustento: [2] Rostrup-Nielsen et al., 2002, Sec. 3.2 (S/C = 2.5–4.0 previene formación de coque en Ni/Al2O3).",
        )
        T_SMR = st.slider(
            "Temperatura de salida R-101 [°C]",
            min_value=700.0,
            max_value=950.0,
            value=850.0,
            step=5.0,
            help="Sustento: [3] Simpson & Lutz, 2007, Tabla 1, p. 4813 (rango típico 700–950 °C; nominal 850 °C).",
        )
        P_SMR = st.slider(
            "Presión de salida R-101 [bar]",
            min_value=15.0,
            max_value=40.0,
            value=28.0,
            step=0.5,
            help="Sustento: [4] Boyano et al., 2011, Tabla 1, pp. 2203–2205 (rango industrial 15–40 bar; nominal 28 bar).",
        )

        st.subheader("3. Aproximaciones al Equilibrio [5]")
        dT_app_SMR = st.number_input(
            "ΔT_app_SMR [°C]",
            min_value=0.0,
            max_value=50.0,
            value=10.0,
            step=1.0,
            help="Sustento: [5] Twigg, Catalyst Handbook, 1996, Sec. 5.2 (aproximación típica 10 °C en reformador primario).",
        )
        dT_app_HTS = st.number_input(
            "ΔT_app_HTS [°C]",
            min_value=0.0,
            max_value=50.0,
            value=15.0,
            step=1.0,
            help="Sustento: [5] Twigg, Catalyst Handbook, 1996, Sec. 6.2 (aproximación típica 15 °C en HTS Fe2O3/Cr2O3).",
        )
        dT_app_LTS = st.number_input(
            "ΔT_app_LTS [°C]",
            min_value=0.0,
            max_value=40.0,
            value=10.0,
            step=1.0,
            help="Sustento: [5] Twigg, Catalyst Handbook, 1996, Sec. 6.3 (aproximación típica 10 °C en LTS Cu/ZnO/Al2O3).",
        )

        st.subheader("4. Eficiencias de Purificación y Horno")
        eta_PSA = st.slider(
            "Recuperación de H2 en PSA (η_PSA)",
            min_value=0.75,
            max_value=0.92,
            value=0.85,
            step=0.01,
            help="Sustento: [3, 6] Simpson & Lutz (2007) y DOE/NETL-2022/3241 (recuperación industrial típica 75–92%, nominal 85%).",
        )
        eta_rad = st.slider(
            "Eficiencia radiante del Horno F-101 (η_rad)",
            min_value=0.40,
            max_value=0.65,
            value=0.54,
            step=0.01,
            help="Sustento: [4] Boyano et al., 2011, Sec. 2 (fracción radiante típica 54% hacia tubos catalíticos del reformador).",
        )

    # Ejecutar simulación estacionaria en tiempo real
    params = {
        "F_GN": F_GN,
        "y_GN": {
            "CH4": y_CH4,
            "C2H6": y_C2H6,
            "C3H8": y_C3H8,
            "CO2": y_CO2,
            "N2": y_N2,
            "H2O": 0.0,
            "CO": 0.0,
            "H2": 0.0,
        },
        "SC": SC,
        "T_SMR": T_SMR,
        "P_SMR": P_SMR,
        "dT_app_SMR": dT_app_SMR,
        "dT_app_HTS": dT_app_HTS,
        "dT_app_LTS": dT_app_LTS,
        "eta_PSA": eta_PSA,
        "eta_rad": eta_rad,
    }
    sim = simulate_plant(params)
    kpi = sim["kpis"]

    # --------------------------------------------------------------------------
    # ENCABEZADO PRINCIPAL Y KPIs GLOBALES
    # --------------------------------------------------------------------------
    st.title("⚗️ Planta Industrial de Producción de Hidrógeno (SMR)")
    st.caption(
        "Simulador termodinámico estacionario con PFD interactivo, equilibrio químico acoplado `[1, 2, 5]`, "
        "propiedades NIST `[7]` y cierre energético/atómico al 100% `[3, 4, 6]`."
    )

    k1, k2, k3, k4, k5 = st.columns(5)
    k1.metric("Producción H2 (99.99%)", f"{kpi['H2_kmol_h']:.1f} kmol/h", f"{kpi['H2_kg_h']:.1f} kg/h ({kpi['H2_tpd']:.2f} t/d)")
    k2.metric("Eficiencia Global (LHV)", f"{kpi['eta_global_LHV_pct']:.2f} %", "Base S1 + S10 [3, 6]")
    k3.metric("Conversión CH4 (R-101)", f"{kpi['conv_CH4_SMR_pct']:.2f} %", f"Shift CO: {kpi['conv_CO_shift_pct']:.1f}%")
    k4.metric("Carga Horno (F-101)", f"{kpi['Q_horno_MW']:.2f} MW", f"Q_R101 = {kpi['Q_R101_MW']:.2f} MW [4]")
    k5.metric("Emisión Específica CO2", f"{kpi['specific_CO2_kg_per_kgH2']:.2f} kg/kg H2", f"GN trim S10: {kpi['F_S10_kmol_h']:.1f} kmol/h")

    # --------------------------------------------------------------------------
    # ZONA SUPERIOR PRINCIPAL — PFD INTERACTIVO + BOTONES CLICABLES DE EQUIPOS
    # --------------------------------------------------------------------------
    st.markdown('<div class="pfd-wrapper">', unsafe_allow_html=True)
    pfd_svg = build_pfd_svg(sim, st.session_state["equipo_seleccionado"])
    st.markdown(pfd_svg, unsafe_allow_html=True)
    st.markdown("</div>", unsafe_allow_html=True)

    st.markdown("**Seleccione un equipo del PFD para inspeccionar sus ecuaciones termodinámicas y balance en tiempo real:**")
    equipment_buttons = [
        ("HDS-101", "[HDS-101]\nDesulfurador ZnO"),
        ("E-101", "[E-101]\nPrecalentador & Mezcla"),
        ("R-101", "[R-101]\nReformador Primario"),
        ("HTS-LTS", "[HTS / LTS]\nReactores Shift"),
        ("V-101", "[V-101]\nFlash Condensador"),
        ("PSA-101", "[PSA-101]\nPurificador H2"),
        ("F-101", "[F-101]\nHorno Radiante"),
    ]
    btn_cols = st.columns(len(equipment_buttons))
    for col, (eq_id, label) in zip(btn_cols, equipment_buttons):
        is_selected = st.session_state["equipo_seleccionado"] == eq_id
        with col:
            if st.button(
                label,
                key=f"btn_eq_{eq_id}",
                type="primary" if is_selected else "secondary",
                use_container_width=True,
            ):
                st.session_state["equipo_seleccionado"] = eq_id
                st.rerun()

    # --------------------------------------------------------------------------
    # ZONA INFERIOR PRINCIPAL — PANEL INSPECTOR DEL EQUIPO SELECCIONADO
    # --------------------------------------------------------------------------
    render_equipment_inspector(st.session_state["equipo_seleccionado"], sim)

    # --------------------------------------------------------------------------
    # SECCIONES ADICIONALES EN PESTAÑAS SECUNDARIAS
    # --------------------------------------------------------------------------
    st.markdown("---")
    tab1, tab2, tab3 = st.tabs(
        [
            "📊 Tabla Global de Corrientes (S1–S10) y Auditoría Atómica",
            "📈 Curvas de Sensibilidad en R-101 (Plotly: T y P)",
            "📚 Base Termodinámica NIST [7] y Referencias [1]–[7]",
        ]
    )

    with tab1:
        st.subheader("Balance Global de Corrientes del Proceso (`S1` a `S10`)")
        global_df = build_global_streams_df(sim)
        st.dataframe(global_df, use_container_width=True, hide_index=True)

        # Botón de descarga a Excel (.xlsx)
        try:
            excel_bytes = generate_excel_bytes(sim, global_df)
            st.download_button(
                label="📥 Descargar Reporte Completo de Planta en Excel (.xlsx)",
                data=excel_bytes,
                file_name="Simulacion_Planta_H2_SMR.xlsx",
                mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                use_container_width=False,
            )
        except Exception as e:
            st.warning(f"Instale `openpyxl` para habilitar exportación `.xlsx` ({e}).")
            st.download_button(
                label="📥 Descargar Tabla de Corrientes (.csv)",
                data=global_df.to_csv(index=False).encode("utf-8"),
                file_name="Corrientes_Planta_H2_SMR.csv",
                mime="text/csv",
            )

        st.subheader("Auditoría de Conservación Atómica (`C, H, O, N`)")
        st.caption(
            "Envolvente global del tren de proceso: Entradas (`S1: GN Fresco` + `S2: Vapor`) vs. "
            "Salidas (`S6: Condensado` + `S8: H2 Producto` + `S9: Gas Cola PSA`)."
        )
        audit_df = sim["atomic_audit"].copy()
        st.dataframe(
            audit_df.style.format(
                {
                    "Entrada (S1 + S2) [kmol át./h]": "{:.6f}",
                    "Salida (S6 + S8 + S9) [kmol át./h]": "{:.6f}",
                    "Desbalance Absoluto [kmol át./h]": "{:.2e}",
                    "Cierre Atómico [%]": "{:.6f}%",
                }
            ),
            use_container_width=True,
            hide_index=True,
        )
        max_err = audit_df["Desbalance Absoluto [kmol át./h]"].abs().max()
        if max_err < 1e-8:
            st.success(
                f"Auditoría Atómica Verificada: Cierre exacto al **100.0000%** en C, H, O y N "
                f"(error máximo numérico = `{max_err:.2e}` kmol átomos/h)."
            )

    with tab2:
        st.subheader("Análisis de Sensibilidad Paramétrica del Reformador Primario (`R-101`)")
        render_sensitivity_plots(sim, params)

    with tab3:
        st.subheader("Propiedades Termodinámicas de las 8 Especies — NIST Chemistry WebBook `[7]`")
        st.latex(r"C_{p,i}(T) = A_i + B_i T + C_i T^2 + D_i T^3 \quad [\text{J/(mol}\cdot\text{K)}], \quad T \in [298.15,\; 1500]\;\text{K} \quad [7]")
        thermo_rows = []
        for sp in SPECIES:
            A, B, C, D = THERMO_DB[sp]["Cp"]
            thermo_rows.append(
                {
                    "Especie": sp,
                    "MW [kg/kmol]": THERMO_DB[sp]["MW"],
                    "ΔH°f,298 [kJ/mol]": THERMO_DB[sp]["dHf_298"],
                    "LHV [kJ/mol]": round(LHV_MOLAR[sp], 2),
                    "A": A,
                    "B": f"{B:.3e}",
                    "C": f"{C:.3e}",
                    "D": f"{D:.3e}",
                }
            )
        st.dataframe(pd.DataFrame(thermo_rows), use_container_width=True, hide_index=True)

        st.subheader("Referencias Bibliográficas Completas (`[1]`–`[7]`)")
        for ref in REFERENCIAS:
            st.markdown(f"- {ref}")


if __name__ == "__main__":
    main()