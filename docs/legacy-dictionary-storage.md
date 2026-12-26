# Legacy dictionary storage — version 2

The primary dictionary is the canonical editable source. The former monolithic path
`data/integraticum_dictionary_cards_unverified.json` is now its **manifest**, not a card array.
It lists the object-row shards in `data/legacy_main/`. This avoids oversized files and permits
individual shards to be reviewed and committed safely.

The compact dictionary in `data/legacy_compact/` is a generated lossless encoding. Every source
row retains its original base fields; reviewed corrections are embedded in the `legacy_review`
field, including the stable source ID, grammar, explicit hold status and original identity guard.
The compact format stores an optional review column after either 14 or 16 base fields.
There is no separate runtime correction file. Raw translation candidates are retained as
evidence and for the existing duplicate and ambiguity decisions; the embedded reviewed meaning
is what the adapter presents.

Both manifests declare the same number of rows, embedded review records, held records, and
`sourceBlob` (Git SHA-1 of the virtual **assembled canonical JSON array**, not the manifest file).
To edit a card, update its canonical object-row shard and, if deliberately adding/removing
records or hold flags, update the declared counts in the primary manifest. Then run:

```sh
node scripts/pack_legacy_dictionary.mjs
node --test tests/catalog-sense-review.test.cjs tests/catalog-storage-parity.test.cjs
```

Commit primary changes, regenerated compact files and both manifests together. The app loads
the compact format first, checks that its manifest matches the primary manifest, validates the
embedded review coverage, and falls back to primary object rows when compact loading fails.
Incomplete data is rejected. The pre-migration monolithic file and standalone review data
are preserved in Git history at the stage 6 checkpoint.
