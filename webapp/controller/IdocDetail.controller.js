sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment"
], function (Controller, JSONModel, MessageToast, MessageBox, Fragment) {
    "use strict";

    return Controller.extend("com.duhamel.project3.controller.IdocDetail", {

        onInit: function () {
            var oModel = new JSONModel({
                busy:                  false,
                Idocnum:               "",
                Ebeln:                 "",
                BasicTypes:            "",
                Direction:             "",
                CreatedAt:             "",
                Status:                "",
                ReceiverProfile:       "",
                ReceiverType:          "",
                PartenerProfilesSender:"",
                PartenerType:          ""
            });
            this.getView().setModel(oModel, "detailModel");

            // Modèle email pour le dialog
            var oEmailModel = new JSONModel({
                emailAddress:      "",
                emailError:        false,
                busy:              false,
                selectedIdocsText: "",
                selectedIdocData:  []
            });
            this.getView().setModel(oEmailModel, "emailModel");

            this.getOwnerComponent()
                .getRouter()
                .getRoute("IdocDetail")
                .attachPatternMatched(this._onPatternMatched, this);
        },

        // ====================== ROUTE PATTERN MATCHED ======================
        _onPatternMatched: function (oEvent) {
            var oArgs = oEvent.getParameter("arguments");
            var sEbeln = decodeURIComponent(oArgs.ebeln || "");   // ← Changé : ebeln au lieu de idocnum

            if (!sEbeln) {
                MessageBox.error("Aucun numéro de commande fourni.");
                return;
            }

            this._loadDetailByEbeln(sEbeln);
        },

        // ====================== CHARGEMENT PAR EBELN ======================
        _loadDetailByEbeln: function (sEbeln) {
            var oDetailModel = this.getView().getModel("detailModel");
            var oODataModel  = this.getOwnerComponent().getModel();

            oDetailModel.setProperty("/busy", true);

            // Recherche par Ebeln (filtre) car plusieurs IDocs peuvent avoir le même Ebeln
            oODataModel.read("/RESULT_IDOCSet", {
                filters: [
                    new sap.ui.model.Filter("Ebeln", sap.ui.model.FilterOperator.EQ, sEbeln)
                ],
                urlParameters: {
                    "$orderby": "Idocnum desc"   // Prendre le plus récent si plusieurs
                },
                success: function (oData) {
                    var aResults = oData.results || [];

                    if (aResults.length === 0) {
                        MessageBox.warning("Aucun IDoc trouvé pour la commande " + sEbeln);
                        oDetailModel.setProperty("/busy", false);
                        return;
                    }

                    // On prend le premier (le plus récent grâce à $orderby)
                    var oItem = aResults[0];
                    var oDate = oItem.CreatedAt instanceof Date
                        ? oItem.CreatedAt
                        : new Date(parseInt(
                            String(oItem.CreatedAt).replace(/\/Date\((\d+)\)\//, "$1")
                        ));

                    oDetailModel.setData({
                        busy:                   false,
                        Idocnum:                oItem.Idocnum,
                        Ebeln:                  oItem.Ebeln || "—",
                        BasicTypes:             oItem.BasicTypes,
                        Direction:              oItem.Direction === "2" ? "Entrant" : "Sortant",
                        CreatedAt:              oDate.toLocaleDateString("fr-FR"),
                        Status:                 oItem.Status,
                        ReceiverProfile:        oItem.ReceiverProfile  || "—",
                        ReceiverType:           oItem.ReceiverType     || "—",
                        PartenerProfilesSender: oItem.PartenerProfilesSender || "—",
                        PartenerType:           oItem.PartenerType     || "—",
                        Email:                  oItem.Email            || "",
                        StateEmail:             oItem.StateEmail       || ""
                    });
                },
                error: function (oError) {
                    oDetailModel.setProperty("/busy", false);
                    MessageBox.error("Erreur lors du chargement des détails pour la commande " + sEbeln);
                    console.error(oError);
                }
            });
        },


        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("IdocList");
        }
    });
});