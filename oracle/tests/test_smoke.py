"""C02 pytest smoke tests verifying Python runtime and independent scientific stack."""

import sys


def test_python_version_and_scientific_stack() -> None:
    assert sys.version_info >= (3, 13), f"Expected Python >=3.13, got {sys.version}"

    import matplotlib
    import numpy
    import pandas
    import pytest
    import scipy

    assert numpy.__version__
    assert scipy.__version__
    assert pandas.__version__
    assert matplotlib.__version__
    assert pytest.__version__
