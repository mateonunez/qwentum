export function families(t) {
  return [
    [
      'Ref.',
      t('Riferimenti e controlli', 'Baselines and controls'),
      [
        ['Original', t('Qwen4 Compact invariato', 'Unmodified Qwen4 Compact')],
        ['Min', t('Modifica di norma minima', 'Minimum-norm edit')],
        ['347°', t('Interferenza nello strato 39', 'Layer 39 interference')],
        ['Selective', t('Apertura e chiusura in 2D', '2D opening and closing rows')],
        ['Timer', t('H2 prima del token 200, altrimenti H1', 'H2 before token 200, otherwise H1')],
      ],
    ],
    [
      'H1',
      t('Contrasto', 'Contrast'),
      [
        [
          'H1',
          t(
            'Amplifica la differenza tra chiusura e apertura',
            'Increase the difference between closing and opening',
          ),
        ],
      ],
    ],
    [
      'H2',
      t('Amplificazione', 'Amplification'),
      [
        [
          'H2',
          t('Stessa norma di H1, direzione originale', 'Match the H1 norm along the original direction'),
        ],
      ],
    ],
    ['H3', t('Miscela', 'Blend'), [['H3', t('Media dei pesi di H1 e H2', 'Average H1 and H2 weights')]]],
    [
      'H4',
      t('Interferenza spettrale', 'Spectral interference'),
      [
        ['H4-A', t('Zeri di Riemann', 'Riemann zeros')],
        ['H4-B', t('Frequenze equidistanti', 'Equally spaced frequencies')],
        ['H4-C', t('Frequenze casuali', 'Random frequencies')],
        ['H4-D', t('Frequenze native', 'Native frequencies')],
      ],
    ],
    [
      'H5',
      t('Direzioni spettrali e protezione', 'Spectral directions and protection'),
      [
        [
          'H5-3D',
          t('315 su apertura, chiusura e fine messaggio', '315 with opening, closing and end of message'),
        ],
        ['H5-315', t('H5.1–2 · 315 sugli stati completi', 'H5.1–2 · 315 on full states')],
        ['H5-Mirror', t('H5.1–2 · Specchio', 'H5.1–2 · Mirror')],
        ['H5.3-A', t('Specchio ×2 protetto', 'Protected mirror ×2')],
        ['H5.3-B', t('315 ×2 protetto', 'Protected 315 ×2')],
        ['H5.3-C', t('Specchio ×1 protetto', 'Protected mirror ×1')],
      ],
    ],
    [
      'H6',
      t('Direzione comportamentale', 'Behavioral direction'),
      [
        ['H6-A', t('Differenza dei centroidi', 'Centroid difference')],
        ['H6-B', t('Discriminante di Fisher', 'Fisher discriminant')],
      ],
    ],
    [
      'H7',
      t('Vincoli di chiusura', 'Closure constraints'),
      [
        ['H7.1', t('Due direzioni · E23 ed E26', 'Two directions · E23 and E26')],
        ['H7-3D', t('Tre direzioni · E13–E26', 'Three directions · E13–E26')],
        ['H7.2-D66', t('135 vincoli · Diamond 66', '135 constraints · Diamond 66')],
        ['H7.2', t('Vincoli sugli esiti a chiusura forzata', 'Constraints from forced-stop outcomes')],
      ],
    ],
    [
      'H8',
      t('Interferenza tra strati', 'Multi-layer interference'),
      [['H8', t('Perturbazioni di rango uno negli strati 38 e 39', 'Rank-one edits in layers 38 and 39')]],
    ],
    [
      'H9',
      t('Selezione con verifica', 'Verified selection'),
      [
        [
          'H9',
          t(
            'Un aggiornamento con verifica su E1–E4. Se fallisce, resta l’originale.',
            'One update checked on E1–E4. Keep Original if the check fails.',
          ),
        ],
      ],
    ],
    [
      'H10',
      t('Interferenza adattiva', 'Adaptive interference'),
      [
        [
          'H10',
          t(
            'H2 se ρ ≥ 0,5 alla prima proposta, altrimenti H1',
            'H2 if ρ ≥ 0.5 at the first proposal, otherwise H1',
          ),
        ],
      ],
    ],
    [
      'H11',
      t('Riconoscimento dei cicli', 'Cycle detection'),
      [
        [
          'H11',
          t(
            'Fisher sui picchi e minimi di correlazione',
            'Fisher direction from correlation peaks and troughs',
          ),
        ],
      ],
    ],
    [
      'H12',
      t('Piano delle attivazioni', 'Activation plane'),
      [
        [
          'H12',
          t('Periodo nativo · 360 fasi in calibrazione', 'Native period · 360 phases during calibration'),
        ],
        ['H12-S', t('Controllo con stati permutati', 'Shuffled-state control')],
        ['H12-R', t('Controllo con piano casuale', 'Random-plane control')],
      ],
    ],
  ].map(([id, title, items]) => ({ id, title, items }))
}
