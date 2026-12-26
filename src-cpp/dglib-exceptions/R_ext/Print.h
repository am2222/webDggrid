// Stand-in for R's <R_ext/Print.h>; see ../Rcpp.h. shapefil.h maps its
// dgprintf macro to Rprintf under DGGRIDR.
#pragma once

#include <stdio.h>
#define Rprintf printf
