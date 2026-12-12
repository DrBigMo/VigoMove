# Anatomy data attribution

Z-Anatomy, *The libre 3D atlas of anatomy*, by Gauthier Kervyn, Marcin Zieliński and contributors,
licensed under CC Attribution-ShareAlike 4.0 International.

- Project: https://www.z-anatomy.com/
- Repository: https://github.com/Z-Anatomy/Models-of-human-anatomy
- Model file: `Z-Anatomy.zip`, in which `Startup.blend` holds the whole-body model
- License: https://creativecommons.org/licenses/by-sa/4.0/

Derived data: the structures come from Z-Anatomy, which builds on BodyParts3D. Z-Anatomy's own
attribution line for the models it adapts reads:

> BodyParts3D - The Database Center for Life Science - CC-BY-SA 2.1 Japan
> Z-Anatomy - The libre 3D atlas of anatomy - CC-BY-SA 4.0

- BodyParts3D: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- Publication: Mitsuhashi et al. (2009), BodyParts3D: 3D structure database for anatomical
  concepts. https://doi.org/10.1093/nar/gkn613

Adaptations made here: the model is exported from `Startup.blend` into one glTF binary per body
system, split by the model's own top-level collections; the scene's display collections,
reference lines, planes, movements, insertion surfaces and helper objects are not exported; structures
are coloured and grouped by the display systems of this interface. Nothing of the geometry is altered.

This site's own code (viewer, pages and export script) is licensed under CC BY-SA 4.0 as well, so the
whole published work carries one license, as the share-alike term asks.

## Parts not included (non-commercial licenses)

Z-Anatomy includes two models it licenses for non-commercial use only, so they are excluded from the
export and do not appear in this atlas:

- Kidney, by Lissie Cowley, CC BY-NC 4.0
- Anatomy of the inner ear, University of Dundee School of Medicine, CC BY-NC-SA 4.0

`scripts/export_gltf.py` skips these structures by name and writes the ones it skipped to
`excluded.txt`, which is committed with the model files.

## Historical asset (not included)

An earlier revision of this interface showed the HuBMAP *3D Reference Organ Set for Female v1.5*
(Kristen Browne and Heidi Schlehlein, CC BY 4.0, DOI 10.48539/HBM352.BTSQ.586). It is no longer
used: Z-Anatomy covers far more structures.

## Muscle surface texture

`textures/muscle-fibres.jpg` is a light micrograph of longitudinally sectioned skeletal muscle
fibres (H&E stain) by Rollroboter, CC BY-SA 3.0, from Wikimedia Commons, resized by Wikimedia.

- File: https://commons.wikimedia.org/wiki/File:Muskel_(_1).jpg
- License: https://creativecommons.org/licenses/by-sa/3.0/

It is used as a surface detail of the muscle layer only: its magenta stain is turned into a grey
map in the page, so the structures keep their own colours. The fibre direction is not tied to each
muscle's own fibre direction.

## Scope

Z-Anatomy is a reference anatomy of one adult male body. Its authors maintain a to-do list of
structures still to be modelled, so this atlas is not a complete model of every human structure or
variation. It is educational and is not a clinical tool.
