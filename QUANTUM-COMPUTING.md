# Quantum computing

**English** · [Guida in italiano](docs/it/quantistica.md) · [Documentation](docs/index.md)

**What can we learn from a measurement, and how much work does it take to learn it?** A circuit can change exponentially many amplitudes. One execution usually returns a single bit string. Designing a useful algorithm means arranging interference so the outcomes reveal a property we care about. The same question guides classical simulation. Predicting a few observables can be much cheaper than reconstructing the state.

## Start with one relative sign

A pure qubit has state `α|0⟩ + β|1⟩`, with complex amplitudes satisfying `|α|² + |β|² = 1`. A measurement in the computational (Z) basis returns 0 or 1 with those respective probabilities. Multiplying both amplitudes by the same phase changes no probabilities in any basis. A **relative** phase can become observable after a gate. [Preskill, states](https://www.preskill.caltech.edu/ph219/chap2_15.pdf) and [measurement](https://www.preskill.caltech.edu/ph219/chap3_15.pdf)

Try the Hadamard gate H twice. The first H creates `|+⟩ = (|0⟩ + |1⟩)/√2` from `|0⟩`. A Z gate changes the sign of the second amplitude to make `|−⟩`. Both states look like fair coins in the Z basis. The second H adds and subtracts the amplitudes, sending `|+⟩` to `|0⟩` and `|−⟩` to `|1⟩`. A fair classical mixture of 0 and 1 still looks random after H.

For several qubits, combine spaces with the tensor product. A controlled X on a fresh zero, controlled by `|+⟩`, produces `(|00⟩ + |11⟩)/√2`. This Bell state cannot be factored into two single-qubit states. Each qubit alone has density matrix `I/2` after tracing out the other. The joint state is pure. A density matrix `ρ` also describes classical mixtures and lets us predict a mean measurement via `Tr(ρ A)` for observable A. [Preskill, chapters 2–5](https://www.preskill.caltech.edu/ph229/)

**Reading path.** Start with [Preskill](https://www.preskill.caltech.edu/ph229/) for intuition, then work through [Nielsen & Chuang, 10th anniversary edition](https://assets.cambridge.org/97811070/02173/toc/9781107002173_toc.pdf) chapters 2 and 4 for the mathematics and circuits, 5–6 for algorithms, 8–9 for noise and distance measures, and 10 for error correction. Use [de Wolf](https://arxiv.org/abs/1907.09415) for linear algebra refreshers in appendices A–B, complexity arguments and exercises. Before moving on, derive the two H outcomes and the Bell state's reduced density matrix.

## What the algorithm extracts

**Periodicity.** The quantum Fourier transform (QFT) maps basis state `|x⟩` to the normalized sum over `|y⟩` with phases `exp(2πixy/N)`. The coefficients live in amplitudes. Reading out a full classical Fourier table would require additional work. [Preskill, §§6.2–6.4](https://www.preskill.caltech.edu/ph219/chap6_20_6A_2022.pdf)

In phase estimation, suppose `U|u⟩ = exp(2πiφ)|u⟩`. Controlled powers of U imprint a phase ramp on a register of m qubits. The inverse QFT turns it into a peak near `2ᵐφ`. For `φ = 3/8` and three control qubits, ideal measurement returns integer 3 exactly. With a superposition of eigenvectors, the weights of the eigenphases follow the squared overlaps. Account for preparing that input and implementing powers up to `U^(2^(m−1))`. [Preskill, §§6.4 and 6.8.2](https://www.preskill.caltech.edu/ph219/chap6_20_6A_2022.pdf)

[Shor](https://arxiv.org/abs/quant-ph/9508027) reduces factoring to order finding. For coprime a and N, the order r is the smallest positive exponent with `aʳ ≡ 1 mod N`. Phase estimation on modular multiplication can yield an approximation to `s/r`. Continued fractions recover candidate denominators, which need checking and sometimes repeated trials. For `a = 2, N = 15`, the residues cycle through 1, 2, 4, 8. With `r = 4`, the two gcds of `2² ± 1` with 15 give 3 and 5. The polynomial runtime is in the bit length of N. A matching classical lower bound remains open.

**Unstructured search.** [Grover](https://arxiv.org/abs/quant-ph/9605043) flips the marked amplitude's sign with an oracle, then reflects amplitudes about their mean. With one marked item among four, the amplitudes after marking are `(−½, ½, ½, ½)`. Reflect about ¼ to get `(1, 0, 0, 0)`. For one marked item among N, [Θ(√N) oracle queries are optimal](https://arxiv.org/abs/quant-ph/9711070) for constant success probability. Charge separately for implementing the oracle and accessing data.

## Pick a classical representation

A dense state vector stores `2ⁿ` complex values, or 16 GiB at 30 qubits in complex128 before workspace. A dense density matrix needs `4ⁿ` values. [Qiskit Aer](https://qiskit.github.io/qiskit-aer/stubs/qiskit_aer.AerSimulator.html) offers both, plus efficient stabilizer simulation for Clifford circuits such as the example below. In [Cirq](https://quantumai.google/cirq/simulate/simulation), use `simulate()` to inspect amplitudes while debugging and `run()` to sample. For continuous evolution with dissipation under a Lindblad model, use [QuTiP's mesolve](https://qutip.readthedocs.io/en/stable/guide/dynamics/dynamics-master.html).

A **matrix product state** (MPS) stores a chain of tensors. Across each cut, the number of independent terms in a Schmidt decomposition sets the minimum exact bond dimension. A GHZ state, `(|00…0⟩ + |11…1⟩)/√2`, needs only two across every nontrivial cut. Other circuits can require exponentially many. Check convergence by raising the bond limit and tightening truncation tolerances. [Vidal](https://arxiv.org/abs/quant-ph/0301063) and [Preskill, §6.9](https://www.preskill.caltech.edu/ph219/chap6_20_6A_2022.pdf)

### Why 100 qubits can be easier than 16

Imagine 50 independent Bell pairs. For each pair, the two halves always agree in a Z measurement. To describe a chain from left to right, ask how many pairs have one half on each side of the current cut. Each split pair doubles the number of independent terms across the cut. For k split pairs, the exact bond dimension there is `2ᵏ`. Keep partners together and at most one pair is split at a time. Put all the first halves first and the middle cut splits all 50. Only the ordering changed. [Tensor networks for quantum computing](https://arxiv.org/abs/2503.08626)

On December 11, 2026, we prepared independent Bell pairs with H and controlled X in Qiskit 2.6.3 and Aer 0.18.4 on an M4 Pro. We summed the array sizes returned by `save_matrix_product_state()` for the final state. These bytes exclude simulator overhead and temporary storage.

| Qubits | Pair order | Largest bond | Stored MPS arrays |
|---:|---|---:|---:|
| 16 | Partners adjacent | 2 | 1,208 bytes |
| 16 | First halves, then second halves | 256 | 2,802,272 bytes |
| 100 | Partners adjacent | 2 | 7,592 bytes |
| 100 | First halves, then second halves | 2⁵⁰ by calculation | Not allocated |

Both 100-qubit arrangements passed the pair-agreement check in all 256 shots. We used MPS for adjacent pairs and the [stabilizer simulator](https://arxiv.org/abs/quant-ph/0406196) for the separated pairs. These gates are Clifford, so the second method can track the constraints directly. A large bond dimension in one representation says little about the cost of another.

**Why matching bits alone are insufficient.** A classical mixture of 00 and 11 also passes the Z check. For a single Bell pair, measuring both in X gave 4,096 agreements out of 4,096. Measuring the first qubit in Z and discarding the result before the X test reduced that to 2,049 out of 4,096. The Z agreement stayed perfect. The second basis reveals the coherence that the first test missed. [IBM Quantum, multiple systems](https://quantum.cloud.ibm.com/learning/en/courses/basics-of-quantum-information/multiple-systems/quantum-information)

For circuits, [quimb](https://quimb.readthedocs.io/en/latest/circuit/circuit-mps.html) can contract a network for a selected output or update an MPS gate by gate. For a spin chain's ground state, compare against the density matrix renormalization group (DMRG), which optimizes an MPS. See the [TeNPy spin chain in Python](https://tenpy.readthedocs.io/en/latest/intro/overview.html) and [ITensor Heisenberg example in Julia](https://docs.itensor.org/ITensorMPS/stable/tutorials/DMRG.html).

### Test the sign on 12 qubits

Save this as `ghz.py` in a scratch directory. From that directory run `uv run --python 3.11 --with qiskit==2.6.3 --with qiskit-aer==0.18.4 ghz.py`.

```python
from qiskit import QuantumCircuit
from qiskit_aer import AerSimulator

n = 12
ghz = QuantumCircuit(n)
ghz.h(0)
for i in range(1, n):
    ghz.cx(i - 1, i)

sim = AerSimulator(method="matrix_product_state")
for basis in ("Z", "X"):
    circuit = ghz.copy()
    if basis == "X":
        circuit.h(range(n))
    circuit.measure_all()
    counts = sim.run(circuit, shots=512, seed_simulator=7).result().get_counts()
    if basis == "Z":
        assert set(counts) == {"0" * n, "1" * n}
    else:
        assert all(bits.count("1") % 2 == 0 for bits in counts)
    print(basis, len(counts), "distinct outcomes")
```

**Local check, December 11, 2026.** The ideal Aer simulation returned two distinct Z strings and 457 distinct X strings in 512 shots per basis. Every X string had even parity. Inserting `ghz.z(0)` before copying the circuit left the Z outcomes unchanged and flipped every X parity to odd. H before readout measures in the X basis. The two branches interfere constructively for one parity and cancel for the other. A 50/50 incoherent mixture gives both parities equally often in expectation. The exact number of distinct X strings can vary.

## What survives noise?

A three-qubit repetition code encodes `α|000⟩ + β|111⟩`. Measuring the parities of adjacent pairs reveals which single bit flipped while preserving the logical amplitudes. A single Z error can change the relative phase undetected. A general distance-d quantum code corrects up to `floor((d−1)/2)` arbitrary qubit errors with ideal recovery. [Preskill, chapter 7](https://www.preskill.caltech.edu/ph219/chap7_26_6A.pdf)

Fault tolerance also protects gates, measurements and recovery against faults during those operations. [Threshold results](https://arxiv.org/abs/quant-ph/9611025) depend on the noise model and construction. In a [surface-code experiment](https://arxiv.org/abs/2408.13687), a distance-7 memory using 101 physical qubits reached a logical error rate of (0.143 ± 0.003)% per correction cycle. That measures storage. Running an algorithm also requires budgets for logical gates, decoding and the total number of cycles.

## What would count as an advantage?

**Chemistry.** In the [variational quantum eigensolver (VQE)](https://arxiv.org/abs/1304.3061), a classical optimizer tunes a trial circuit to minimize the measured energy. For a normalized state, the exact expectation of the chosen Hamiltonian upper-bounds its ground energy. A finite sample estimate can fall below it. Reproduce a small molecule against exact diagonalization in the same basis and active space. Include measurement and optimization costs. [PennyLane](https://docs.pennylane.ai/en/stable/introduction/interfaces.html) supports differentiating these circuits. [Lee et al.](https://arxiv.org/abs/2208.02199) found insufficient evidence for exponential advantage in ground-energy estimation across chemical space.

**Optimization.** For Max-Cut, [QAOA](https://arxiv.org/abs/1411.4028) alternates a phase based on the number of edges cut with a mixing operation for p rounds. Tune the angles, then sample partitions. Track the mean cut, the best cut under a fixed budget and time to reach a target. [A 2026 comparison with Goemans–Williamson](https://arxiv.org/abs/2604.08367) examined default implementations per shot. Its conclusions are specific to those settings. [Bounds on high-girth regular graphs](https://arxiv.org/abs/2106.05900) also depend on locality and graph family.

**Materials and spin dynamics.** [Leviatan et al.](https://arxiv.org/abs/2607.24937) measured magnetization in a periodically driven Ising model up to 74 qubits, where their large classical simulations struggled at late times. In a [December 2026 preprint](https://arxiv.org/html/2612.04039v1), Wang et al. used short-range thermal correlations to approximate the late-time plateau. They report 3–4% agreement for selected observables on 51 and 74 qubits in under one GPU-hour. That leaves open tighter tolerances, other observables and reconstruction of the full dynamics.

For any comparison, specify the instance family, output, target precision and success probability first. Compare total cost against the strongest available classical method for that output. Separate a query bound, a simulator check, a hardware measurement and an end-to-end speedup in the report.
