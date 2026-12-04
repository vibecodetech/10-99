#!/usr/bin/env python3
"""File: scripts/narco/terrainReferenceGranuleDiagnostics.py — residual sensitivity.
L2 research; owns descriptive granule-balanced residual statistics, consumed by
scripts/narco/auditTerrainReferenceReplay.py only after verified raw comparison.
Depends on NumPy; tested by tests/terrain-reference-observations.py. Inputs are
aligned original granule IDs and finite residuals in metres at matched controls.
No observation weighting by claimed uncertainty, p-values, independence or terrain
admission. Equal weight per observed granule is an explicit diagnostic policy,
not a population estimator. Leave-one-granule-out is sensitivity, not a confidence
interval. Deterministic, O(n * model count) storage/time apart from group sorting;
caller bounds observations and models. No network, I/O or world mutation.
R84 register and world-reconstruction.md. Experimental research only.
"""
from itertools import combinations
import numpy as np


def diagnose(granules, residuals, model_names):
    """Compare equal-granule and point-weighted error without assuming independence."""
    ids = np.asarray(granules)
    errors = np.asarray(residuals,dtype=np.float64)
    if (errors.shape != (len(ids),len(model_names)) or not np.isfinite(errors).all()
            or not 1 <= len(model_names) <= 4 or len(set(model_names)) != len(model_names)):
        raise ValueError('Invalid aligned granule residual diagnostics')
    if not len(ids):
        return {'observations':0,'granules':0,'sourceAuthority':False}
    _, inverse, counts = np.unique(ids,return_inverse=True,return_counts=True)
    k=len(counts)
    squared=errors*errors
    if not np.isfinite(squared).all():
        raise ValueError('Nonfinite squared residual')
    # Every observed granule contributes one mean squared error, regardless of row count.
    mse=np.column_stack([np.bincount(inverse,weights=squared[:,j],minlength=k)/counts for j in range(len(model_names))])
    balanced=np.sqrt(mse.mean(axis=0))
    # Removing one complete granule avoids treating adjacent track segments as independent.
    loo=np.sqrt(np.maximum(0,(mse.sum(axis=0)-mse)/(k-1))) if k>1 else None
    models={name:{'equalGranuleRmseM':float(balanced[j]),'pointWeightedRmseM':float(np.sqrt(squared[:,j].mean()))}
            for j,name in enumerate(model_names)}
    pairs=[]
    for i,j in combinations(range(len(model_names)),2):
        delta=mse[:,i]-mse[:,j]
        # Negative values favor A by this descriptive metric, not by an accuracy certificate.
        difference=loo[:,i]-loo[:,j] if loo is not None else None
        pairs.append({'modelA':model_names[i],'modelB':model_names[j],
                      'granulesLowerMseA':int((delta<0).sum()),'granulesLowerMseB':int((delta>0).sum()),
                      'granulesTiedMse':int((delta==0).sum()),
                      'leaveOneGranuleOutDeltaRmseM':None if difference is None else [float(difference.min()),float(difference.max())]})
    return {'observations':len(ids),'granules':k,'largestGranuleObservations':int(counts.max()),
            'largestGranuleShare':float(counts.max()/len(ids)),'models':models,'pairs':pairs,'sourceAuthority':False,
            'limitation':'Descriptive equal-granule sensitivity only; no scientific quality or independence admission'}
