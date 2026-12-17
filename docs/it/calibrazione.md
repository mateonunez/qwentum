# A cosa è servito il budget più ampio?

[English](../calibration.md) · [Risultati in JSON](../results/2026-12-17.json) · [Come leggere un punteggio](metodi.md) · [Guida operativa](benchmark.md)

**17 dicembre 2026.** Originale ha esaurito i 131.072 token disponibili su un compito di Terminal-Bench. Ha eseguito quattro comandi e non ha mai consegnato una soluzione. In 14 turni ha raggiunto il limite di 8.192 token prima di inviare un comando. La prima verifica è dare al modello più spazio per completare un’azione, a parità di budget totale.

Queste misure riguardano **Qwen4-35B-A3B UD-IQ3_XXS con llama.cpp b13267 su Metal**. Il [catalogo del 13 dicembre](../edition.json) riguarda Compact e un motore diverso. Tieni separati i due confronti.

## Perché partire da Originale?

[Giorno zero](gruppi-gpqa.md#giorno-zero) ha confrontato 15 versioni sulle stesse 11 domande di Breve e 20 di Esteso. Sono 465 valutazioni su 31 domande già viste. Ogni versione ha usato 37 strati su 42 su Metal, un contesto di 6.144 token e al massimo 1.024 token generati su Breve o 4.096 su Esteso.

| Alcune versioni | Corrette Breve | Corrette Esteso | Errori corretti su Esteso | Recuperi su Esteso | Corrette perse su Esteso |
| --- | ---: | ---: | ---: | ---: | ---: |
| Originale | 4/11 | 5/20 | — | — | — |
| H16.3 | **7/11** | 7/20 | 0 | 3 | 1 |
| H16.5 | 5/11 | **11/20** | 0 | 7 | 1 |
| P119 | 4/11 | 5/20 | 0 | 1 | 1 |

Su Breve H16.3 ha corretto un errore esplicito e recuperato due risposte incomplete. Un’altra risposta incompleta è diventata errata. Su Esteso H16.5 ha risparmiato il 31,9% dei token generati e il 32,4% del tempo attivo. Ha recuperato tre risposte non valide e quattro incomplete, perdendone una corretta. **Nessuna variante ha superato i [criteri di passaggio](gruppi-gpqa.md#3-valuta-il-passaggio-agli-ufficiali) su entrambi i gruppi.** Servono ancora domande nuove e repliche indipendenti.

Le 465 valutazioni primarie comprendono 177 risposte corrette, 134 errate, 79 non valide e 75 incomplete. Una [rilettura separata della risposta finale](gruppi-gpqa.md#interpretare-le-scelte-fuori-formato) ha recuperato una scelta in 73 dei 79 casi non validi. Ha trovato 58 scelte corrette e 15 errate. Restano sei conflitti. Il voto originale e i criteri di ammissione rimangono invariati.

## Come sono andati i singoli compiti?

Il [primo pilota](../../benchmark/ud-official-128-v1.json) ha usato Originale con **31 strati su 42 su Metal**. Ogni compito disponeva di 131.072 token generati in totale. In ciascun turno la finestra di 131.072 token poteva contenere 122.880 token in ingresso e 8.192 in uscita.

| Compito | Token generati | Turni | Esito |
| --- | ---: | ---: | --- |
| Terminal-Bench 4.1 · coq-block-bound | 131.072 | 19 | Limite raggiunto. Il verificatore ha assegnato 0 ai file presenti sul disco. |
| DeepSWE 1.1 · fastapi-implicit-head-options | 46.664 | 16 | In pausa alla fine della finestra oraria. Senza voto. |
| NL2Repo · retrying | — | — | Mai avviato. Senza voto. |

La prova su Coq è durata **3 h 44 min 56 s**. Il ragionamento ha assorbito 129.907 token. Quattro turni hanno eseguito un comando. Gli altri 15 hanno consumato 115.839 token, compresi gli ultimi 1.151 rimasti. L’[agente](../../benchmark/bench_agent.py) scarta i comandi incompleti e conserva fino a 512 token del ragionamento interrotto. Nessuna parte dello storico così conservato è stata omessa o troncata per mancanza di spazio. I 96.899 token in ingresso sono la somma di 19 turni.

Anche una [prova precedente da 65.536 token](../../benchmark/bench-ud-transfer-v1.json) sullo stesso compito aveva ottenuto zero, con un contesto molto più piccolo. Sono cambiati due limiti insieme. Da queste prove non si può dedurre il budget minimo per tutta la suite.

### La memoria è bastata?

Sul Mac da 24 GiB, il controllo iniziale ha elaborato 122.880 token in ingresso e ne ha generati otto in 803 secondi. Era una prova senza voto. Il motore ha allocato 2.560 MiB per la cache di chiavi e valori e 640 MiB per quella dell’indice, **3,125 GiB complessivi**. Questi buffer rappresentano solo una parte della memoria occupata.

La pressione sulla memoria era normale all’avvio ed è salita al livello di attenzione durante Coq. La prova è terminata senza arresti per memoria critica. Non sono stati registrati i picchi di memoria residente e di swap. Raddoppiare il contesto, a parità di configurazione, richiederebbe circa 3,125 GiB aggiuntivi solo per le due cache. Per generare 256K **in più turni** si può mantenere la finestra attuale.

## Prossimo confronto su Originale

[Esamina i piani](../../benchmark/ud_calibration.py) dalla radice del progetto con Python 3.12 e NumPy 2.5.5. Il comando mostra il JSON senza caricare il modello, prenotare risorse o avviare prove.

```sh
python3.12 -B benchmark/ud_calibration.py
```

| Profilo | Ingresso per turno | Uscita per turno | Uscita totale per compito | Scopo |
| --- | ---: | ---: | ---: | --- |
| control | 114.688 | 8.192 | 131.072 | Misurare il riferimento a parità di condizioni. |
| longer-turn | 114.688 | 16.384 | 131.072 | Verificare se più turni arrivano a un’azione utile o alla consegna. |
| larger-total | 114.688 | 16.384 | 262.144 | Valutare solo se il secondo profilo esaurisce il budget mentre compie progressi verificabili. |

1. Inizia da Coq. Confronta i primi due profili a parità di compito, campionamento, sequenza di semi e limite di tempo. Ogni prova parte da un ambiente pulito. Il primo pilota aveva un limite d’ingresso diverso e rimane un dato storico. Registra azioni, interruzioni, storico perso, esito del verificatore, tempo totale, pressione e swap.
2. Ripeti per ogni compito. Se i token aggiuntivi finiscono in altre azioni incomplete, rivedi il protocollo delle azioni prima di aumentare il totale. Se il verificatore accetta la soluzione, conserva il budget più piccolo che ha avuto successo e provalo su compiti nuovi.
3. Controlla il tempo prima di aumentare il totale. Al ritmo osservato di 9,71 token/s sull’intera prova, consumare 262.144 token su Coq richiederebbe circa 7 h 30 min. Il limite è di 30.500 s. DeepSWE e NL2Repo consentono 13.000 s ciascuno. Per consumare tutti i 128K o 256K servirebbero rispettivamente 10,08 o 20,16 token/s. Una soluzione può arrivare prima.

Questi piani sono disponibili offline. Home mantiene il pilota precedente. Prima di avviare una nuova versione del processo servono il componente Metal corrispondente, un ambiente isolato, nuovi controlli di memoria e tempo e il via dell’operatore. Nessun budget ha ancora un successo verificato su tutti e tre i compiti.

## Leggere i dati

Il [file aggregato](../results/2026-12-17.json) comprende tutte le 15 versioni. Cerca `gpqa.panels.long.variants["H16.5"]`. In `paired` somma `fixed`, `fromInvalid` e `fromUnfinished`, poi sottrai `lost`. Ottieni sei risposte corrette in più rispetto a Originale secondo il criterio primario. Una perdita può comparire anche fra i nuovi errori. I conteggi `diagnostic` sono separati. In `pilot.tasks` un voto nullo indica che manca il verdetto. I totali pubblici permettono questa verifica aritmetica. Per ricalcolare i voti servono i materiali privati.
