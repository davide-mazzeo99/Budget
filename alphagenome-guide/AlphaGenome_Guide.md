# AlphaGenome — A Practical Technical Guide

*From installation to variant scoring, splicing analysis, batch pipelines and the Atlas.*
*Last checked against the `alphagenome` Python package v0.9.x and alphagenomedocs.com, October 2026.*

---

## Contents

1. [What AlphaGenome is (and isn't)](#1-what-alphagenome-is-and-isnt)
2. [AlphaGenome vs AlphaFold vs AlphaMissense](#2-alphagenome-vs-alphafold-vs-alphamissense)
3. [Ways to access the model](#3-ways-to-access-the-model)
4. [Installation and API key](#4-installation-and-api-key)
5. [Core concepts you must get right](#5-core-concepts-you-must-get-right)
6. [Recipes (code)](#6-recipes-code)
7. [Use-case catalogue](#7-use-case-catalogue)
8. [Interpreting scores — best practices](#8-interpreting-scores--best-practices)
9. [Limitations](#9-limitations)
10. [Troubleshooting and quotas](#10-troubleshooting-and-quotas)
11. [Resources and citation](#11-resources-and-citation)

---

## 1. What AlphaGenome is (and isn't)

AlphaGenome (Google DeepMind; Avsec et al., *Nature* 2026) is a sequence-to-function deep learning model. It takes **up to 1 Mb of DNA sequence** and predicts thousands of **functional genomic tracks**, mostly at **single-base resolution**, for human (hg38) and mouse (mm10).

**Input:** one DNA sequence (or genomic interval) of 16 kb, ~100 kb, ~500 kb or 1 Mb.
**Output:** predicted experimental signals across hundreds of cell types and tissues, plus variant-effect scores (ALT − REF).

**It does NOT:** predict protein structure, protein function, or patient-level phenotypes. It is not diploid-aware and is not a clinical diagnostic tool.

### 1.1 Output types (human model)

| `OutputType` | What it predicts | Resolution | Human tracks |
|---|---|---|---|
| `RNA_SEQ` | Gene expression (polyA+ and total RNA; some stranded) | 1 bp | 667 |
| `CAGE` | TSS activity (Cap Analysis of Gene Expression) | 1 bp | 546 |
| `PROCAP` | TSS activity (PRO-cap) | 1 bp | 12 |
| `DNASE` | Chromatin accessibility (DNase-seq) | 1 bp | 305 |
| `ATAC` | Chromatin accessibility (ATAC-seq) | 1 bp | 167 |
| `CHIP_HISTONE` | 24 histone marks (H3K27ac, H3K4me3, …) | 128 bp | 1,116 |
| `CHIP_TF` | Binding of 43 transcription factors | 128 bp | 1,617 |
| `SPLICE_SITES` | Donor/acceptor probability per base | 1 bp | 4 |
| `SPLICE_SITE_USAGE` | Fraction of transcripts using each site | 1 bp | 734 |
| `SPLICE_JUNCTIONS` | Junction read counts (≤512 donors × 512 acceptors per strand) | 1 bp | 734 |
| `CONTACT_MAPS` | 3D contacts (Hi-C/Micro-C, distance-normalised) | 2,048 bp | 28 |

Track counts differ for mouse. Query them with `dna_model.output_metadata(...)` (see §6.1).

### 1.2 Model versions

- `ModelVersion.ALL_FOLDS` (the default): a distilled student model trained from an ensemble of teachers. Use this one.
- `FOLD_0` … `FOLD_3`: each has one quarter of the genome held out. Use these only for benchmarking on held-out regions.

---

## 2. AlphaGenome vs AlphaFold vs AlphaMissense

These three DeepMind models answer different questions. People often mix them up.

| | **AlphaGenome** | **AlphaFold (2/3)** | **AlphaMissense** |
|---|---|---|---|
| Question answered | What does this DNA *do* in this cell type, and what changes when I mutate it? | What 3D structure does this protein (or complex) adopt? | Is this amino-acid substitution likely pathogenic? |
| Input | DNA sequence, 16 kb–1 Mb | Protein sequence(s); AF3 also takes DNA/RNA, ligands, ions and PTMs | Missense variant (protein position + AA change) |
| Output | Expression, splicing, accessibility, histone marks, TF binding, 3D contacts; variant deltas | Atomic coordinates + confidence (pLDDT, PAE, ipTM) | Pathogenicity score from 0 to 1 |
| Genome scope | Coding + **non-coding** (~98% of genome) | Protein-coding only | Missense only |
| Access | Free API (non-commercial), Atlas portal, weights for local use | AlphaFold Server (AF3, non-commercial), AF3 code + weights on academic request, AlphaFold DB | Precomputed tables (≈71M variants), AlphaFold DB annotations |

### 2.1 How to combine them: variant to structure

A typical workflow for a variant near an exon:

1. **AlphaGenome:** score the variant for splicing (§6.6). Is a donor or acceptor lost, a cryptic site created, or an exon skipped?
2. **AlphaGenome:** inspect the predicted junctions (sashimi plot, PSI) to reconstruct the likely aberrant transcript.
3. **Translate** the aberrant transcript yourself (Biopython/EMBOSS). Does it keep the frame or create an in-frame deletion? Is there a premature stop codon (PTC)? A PTC that sits more than ~50–55 nt upstream of the last exon–exon junction usually triggers NMD.
4. **AlphaFold (Server/AF3):** for an in-frame isoform, predict the variant protein's structure. Compare it to the WT model in the AlphaFold DB (pLDDT, domain integrity, interfaces with partners).
5. **AlphaMissense:** if the variant is also missense, check its protein-level pathogenicity score.
6. **AlphaGenome Atlas (AVI score):** the AVI score already combines AlphaGenome's regulatory predictions with AlphaMissense into a single number for every possible SNV. Use it as a quick first pass.

> Rule of thumb: AlphaGenome tells you **whether and how the RNA changes**. AlphaFold tells you **what the resulting protein looks like**.

---

## 3. Ways to access the model

| Route | Best for | Cost / licence | Hardware |
|---|---|---|---|
| **AlphaGenome API** (`alphagenome` Python client) | Most users; up to thousands of predictions | Free, **non-commercial**; rate varies with demand | Any laptop, or Colab |
| **AlphaGenome Atlas** (web portal + `alphagenome.atlas` API) | Instant lookup of precomputed scores for all ~9 billion possible human SNVs; AVI score | Free for academic research | None |
| **Local weights** (`alphagenome_research`, JAX) | More than ~1M predictions, offline/private data, custom heads | Weights under non-commercial terms (Kaggle / Hugging Face) | NVIDIA H100-class GPU for inference |
| **Google Cloud** (Model Garden / Agent Platform) | Commercial use | Paid | Managed |

The API is "well suited for smaller to medium-scale analyses (1000s of predictions)" and "likely not suitable for … more than 1 million predictions". Above that scale, use local weights.

---

## 4. Installation and API key

### 4.1 Get an API key

1. Go to **https://deepmind.google.com/science/alphagenome** and request a key (requires accepting the non-commercial terms).
2. Store it as an environment variable. **Never hard-code it** in notebooks you share.

```bash
# ~/.bashrc or ~/.zshrc
export ALPHA_GENOME_API_KEY="your-key-here"
```

`alphagenome.colab_utils.get_api_key()` checks the `ALPHA_GENOME_API_KEY` environment variable first, then Colab secrets.

### 4.2 Install (Python ≥ 3.10)

**pip + venv (simplest):**

```bash
python -m venv ag-env
source ag-env/bin/activate        # Windows: ag-env\Scripts\activate
pip install -U alphagenome
```

**conda:**

```bash
conda create -n alphagenome python=3.11 -y
conda activate alphagenome
pip install -U alphagenome        # also available via: conda install -c bioconda alphagenome
```

**uv (fast):**

```bash
uv venv && source .venv/bin/activate
uv pip install alphagenome
```

**From source (latest/dev):**

```bash
git clone https://github.com/google-deepmind/alphagenome.git
pip install -e ./alphagenome
```

**Extras you will want for analysis:** `pip install jupyterlab pyfaidx pysam cyvcf2 seaborn`

### 4.3 Google Colab

1. Open a notebook and click 🔑 **Secrets** in the left panel.
2. Add a secret named `ALPHA_GENOME_API_KEY`, paste your key, and enable notebook access.
3. Run `!pip install alphagenome`.

### 4.4 Smoke test

```python
from alphagenome import colab_utils
from alphagenome.models import dna_client

dna_model = dna_client.create(colab_utils.get_api_key())

out = dna_model.predict_sequence(
    sequence='GATTACA'.center(dna_client.SEQUENCE_LENGTH_16KB, 'N'),
    requested_outputs=[dna_client.OutputType.DNASE],
    ontology_terms=['UBERON:0002048'],   # lung
)
print(out.dnase.values.shape)            # (16384, n_tracks)
```

If this prints a shape, everything works.

---

## 5. Core concepts you must get right

### 5.1 Coordinates: the #1 source of bugs

| Object | Convention | Example |
|---|---|---|
| `genome.Interval(chrom, start, end)` | **0-based, half-open** `[start, end)`, like BED | First base of chr1 = `Interval('chr1', 0, 1)` |
| `genome.Variant(chrom, position, ref, alt)` | **1-based** position, like VCF | Copy `POS` from a VCF directly |
| Genome build | **hg38** (GRCh38.p13) / **mm10** (GRCm38.p6) | LiftOver hg19 → hg38 first |
| Chromosome names | `'chr1'`, `'chrX'` (UCSC style) | `Variant.from_str` adds `chr` if missing |

```python
from alphagenome.data import genome
v = genome.Variant.from_str('chr22:36201698:A>C')   # format chrom:pos:REF>ALT
```

Always check that `REF` matches hg38 at that position, for example with `pyfaidx` or `alphagenome.io.fasta.FastaExtractor`.

### 5.2 Supported sequence lengths

```python
dna_client.SEQUENCE_LENGTH_16KB    # 16,384
dna_client.SEQUENCE_LENGTH_100KB   # 131,072
dna_client.SEQUENCE_LENGTH_500KB   # 524,288
dna_client.SEQUENCE_LENGTH_1MB     # 1,048,576  ← recommended
```

Use `interval.resize(L)` to grow or shrink an interval around its centre. This uses real flanking genome sequence, not padding. For variants, use `variant.reference_interval.resize(L)`.

**1 Mb gives the best results**, especially for gene-level expression and splicing. Use 16 kb for fast exploration and for ISM.

### 5.3 Ontology terms (cell type / tissue)

Tracks are tagged with ontology CURIEs:

- `UBERON:` = tissues (e.g. `UBERON:0002107` liver, `UBERON:0002048` lung)
- `CL:` = cell types (e.g. `CL:0000084` T cell)
- `EFO:` / `CLO:` = cell lines (e.g. `EFO:0002067` K562)

Pass `ontology_terms=[...]` to restrict predictions, which makes them faster and lighter. Pass `None` to get every track. Look up terms in the metadata (§6.1) or with EBI OLS (https://www.ebi.ac.uk/ols4).

### 5.4 Strand

Track metadata uses `+`, `-` or `.` (unstranded). Stranded RNA assays have two tracks per biosample. For a minus-strand gene, use `.filter_to_negative_strand()` or `.filter_to_nonpositive_strand()`, which keeps unstranded tracks too.

### 5.5 Key objects

| Object | Contains |
|---|---|
| `Output` | One attribute per output type (`.rna_seq`, `.dnase`, `.splice_junctions`, …) |
| `TrackData` | `.values` (np.ndarray, positions × tracks), `.metadata` (DataFrame), `.interval`, `.resolution` |
| `VariantOutput` | `.reference` and `.alternate`, each an `Output` |
| Variant scores | `anndata.AnnData`: `.X` scores, `.obs` genes, `.var` tracks, `.uns` variant/interval/scorer, `.layers['quantiles']` when available |

Useful `TrackData` methods: `.resize()`, `.slice_by_interval()`, `.slice_by_positions()`, `.select_tracks_by_name()`, `.select_tracks_by_index()`, `.filter_tracks(mask)`, `.change_resolution()`, `.reverse_complement()`, `.filter_to_positive_strand()` and the other strand filters.

### 5.6 Client methods at a glance

| Method | Use |
|---|---|
| `predict_sequence(s)` | Raw DNA string(s) of a supported length |
| `predict_interval(s)` | Reference genome interval(s) |
| `predict_variant(s)` | REF and ALT tracks for a variant |
| `score_variant(s)` | Scalar ALT-vs-REF effect scores (per gene × track) |
| `score_ism_variants` | All 3 alternatives at every base of a sub-interval |
| `score_interval(s)` | Scalar summaries of an interval (e.g. gene expression level) |
| `output_metadata(organism)` | Track catalogue |

Plural methods take `max_workers` (default 5) and `progress_bar`. Every method accepts `organism=dna_client.Organism.MUS_MUSCULUS` for mouse.

---
