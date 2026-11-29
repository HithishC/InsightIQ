
from fastapi import APIRouter, UploadFile, File, HTTPException
import pandas as pd
import io
import uuid
from docx import Document

router = APIRouter(prefix="/api/datasets", tags=["Datasets"])

datasets = {}


def read_word_dataset(contents):
    """Read structured data from tables in a Word document."""
    document = Document(io.BytesIO(contents))

    if not document.tables:
        raise ValueError(
            "No tables found in this Word document. "
            "Please upload a .docx file containing a data table."
        )

    all_rows = []
    headers = None

    for table in document.tables:
        table_rows = []

        for row in table.rows:
            values = [cell.text.strip() for cell in row.cells]
            table_rows.append(values)

        if not table_rows:
            continue

        current_headers = table_rows[0]

        if headers is None:
            headers = current_headers

            if not any(header.strip() for header in headers):
                raise ValueError(
                    "The first table row must contain column headings."
                )

            # Give blank headings a default name.
            headers = [
                header if header else f"Column_{index + 1}"
                for index, header in enumerate(headers)
            ]

            all_rows.extend(table_rows[1:])

        elif current_headers == headers:
            all_rows.extend(table_rows[1:])

    if not headers or not all_rows:
        raise ValueError(
            "The Word document does not contain any data rows."
        )

    # Keep each row aligned with the header count.
    normalized_rows = []

    for row in all_rows:
        row = row[:len(headers)]

        while len(row) < len(headers):
            row.append("")

        normalized_rows.append(row)

    return pd.DataFrame(normalized_rows, columns=headers)


@router.post("/upload")
async def upload_dataset(file: UploadFile = File(...)):
    filename = file.filename or ""
    extension = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""

    allowed_extensions = ("csv", "xlsx", "xls", "docx")

    if extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV, Excel (.xlsx/.xls), or Word (.docx) file."
        )

    try:
        contents = await file.read()

        if not contents:
            raise ValueError("The uploaded file is empty.")

        if extension == "csv":
            dataframe = pd.read_csv(io.BytesIO(contents))

        elif extension in ("xlsx", "xls"):
            dataframe = pd.read_excel(io.BytesIO(contents))

        else:
            dataframe = read_word_dataset(contents)

        if dataframe.empty:
            raise ValueError("The uploaded file does not contain any data rows.")

        if len(dataframe.columns) == 0:
            raise ValueError("No columns were found in the uploaded file.")

        # Clean column names.
        dataframe.columns = [
            str(column).strip() or f"Column_{index + 1}"
            for index, column in enumerate(dataframe.columns)
        ]

        # Convert missing values and unsupported values safely.
        dataframe = dataframe.fillna("")
        dataframe = dataframe.astype(str)

        dataset_id = str(uuid.uuid4())

        dataset_info = {
            "id": dataset_id,
            "filename": filename,
            "rows": int(dataframe.shape[0]),
            "columns": int(dataframe.shape[1]),
            "column_names": dataframe.columns.tolist(),
            "data": dataframe.to_dict(orient="records"),
        }

        datasets[dataset_id] = dataset_info

        return {
            "id": dataset_id,
            "filename": filename,
            "rows": int(dataframe.shape[0]),
            "columns": int(dataframe.shape[1]),
            "column_names": dataframe.columns.tolist(),
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=400,
            detail=f"Could not read the uploaded file: {str(error)}"
        )

    finally:
        await file.close()


@router.get("")
def get_datasets():
    return [
        {
            "id": dataset["id"],
            "filename": dataset["filename"],
            "rows": dataset["rows"],
            "columns": dataset["columns"],
            "column_names": dataset["column_names"],
        }
        for dataset in datasets.values()
    ]


@router.get("/{dataset_id}")
def get_dataset(dataset_id: str):
    dataset = datasets.get(dataset_id)

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found."
        )

    return dataset
