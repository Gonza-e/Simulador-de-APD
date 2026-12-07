# Eliminación de producciones inútiles — referencia
Fuente: SSL3, Unidad IV, II.2.2.3.

## Algoritmo
**Marcado T** (producciones que derivan algún string terminal):
```
P0 = N0 = ∅ ; i = 0
P(i+1) = { A → α ∈ P / α ∈ (N_i ∪ T)* }
N(i+1) = { A ∈ N ∪ {Σ} / A → α ∈ P(i+1) }
repetir mientras P(i+1) ≠ P_i ;  P_T = P(i+1), N_T = N(i+1)
```
**Marcado Σ** (producciones alcanzables desde Σ, usando solo P_T):
```
Q1 = { Σ → α ∈ P_T }
Q(i+1) = Q_i ∪ { A → α ∈ P_T / existe B → βAγ ∈ Q_i }
repetir hasta que no cambie ; P_Σ = Q final   (= producciones útiles)
```
- Etiqueta por producción: iteración en que entró por primera vez (T1, T2…; Σ1, Σ2…) o "—".
- Conjuntos acumulados de no terminales: N_i (marcado T) y M_i (marcado Σ: no terminales que aparecen en los lados derechos de Q_i, unidos con M(i-1)).
- Test de vacío: si Σ ∉ N_T entonces L(G) = ∅.

## Ejemplo dorado 1 (apunte, Ej. 5)
`Σ→S; S→AB; S→aS; S→a; B→Sb; C→aC`
- P1={S→a}, N1={S}; P2=P1∪{Σ→S, S→aS, B→Sb}, N2={Σ,S,B}; P3=P2.
- Q1={Σ→S}; Q2=Q1∪{S→aS, S→a}; Q3=Q2.
- Útiles: {Σ→S, S→aS, S→a}.

## Ejemplo dorado 2 (parcial 2016 toma 2) — VERIFICAR TRANSCRIPCIÓN (viene de una foto)
`Σ→S; S→aGYZ; S→XS; S→X; X→XbX; X→YY; Y→bYY; Y→a; Y→ZZ; Z→aZW; Z→ZbZ; W→bWW; W→XaZ; G→a; G→Ga`
Calculado a mano:
- T1={Y→a, G→a}; T2 agrega {Y→bYY, G→Ga, X→YY}; T3 agrega {S→X, X→XbX}; T4 agrega {Σ→S, S→XS}.
- N1={Y,G}; N2=N1∪{X}; N3=N2∪{S}; N4=N3∪{Σ}.
- Σ1={Σ→S}; Σ2 agrega {S→XS, S→X}; Σ3 agrega {X→XbX, X→YY}; Σ4 agrega {Y→bYY, Y→a}.
- M1={S}; M2={S,X}; M3={S,X,Y}; M4=M3.
- Útiles: esas 7. Inútiles: S→aGYZ, Y→ZZ, Z→aZW, Z→ZbZ, W→bWW, W→XaZ, G→a, G→Ga.

## Casos borde
Σ ∉ N_T (lenguaje vacío); gramática sin inútiles; no terminal sin producciones.
