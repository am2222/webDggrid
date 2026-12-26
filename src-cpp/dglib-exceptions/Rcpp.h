// Stand-in for the R package's <Rcpp.h>, which dglib/DgBase.h includes when
// DGGRIDR is defined (see CMakeLists.txt). dglib only uses the two streams.
#pragma once

#include <iostream>

namespace Rcpp {
static std::ostream &Rcout = std::cout;
static std::ostream &Rcerr = std::cerr;
} // namespace Rcpp
