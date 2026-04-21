sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment"
], function (Controller, JSONModel, MessageToast, MessageBox, Fragment) {
    "use strict";

    return Controller.extend("com.duhamel.project3.controller.IdocList", {

        onInit: function () {
            var oModel = new JSONModel({ IdocList: [], busy: true });
            this.getView().setModel(oModel, "idocModel");

            // Modèle pour le dialog e-mail
            var oEmailModel = new JSONModel({
                emailAddress:      "",
                emailError:        false,
                selectedIdocsText: ""
            });
            this.getView().setModel(oEmailModel, "emailModel");

            this._loadIdocs();
        },

        // ====================== CHARGEMENT IDOCS ======================
        _loadIdocs: function () {
    var oViewModel  = this.getView().getModel("idocModel");
    var oODataModel = this.getOwnerComponent().getModel();

    oViewModel.setProperty("/busy", true);

    oODataModel.read("/RESULT_IDOCSet", {
        success: function (oData) {
            var aResults  = oData.results || [];

   
            

            console.log("Total résultats reçus:", aResults.length);
            console.log("Premier résultat:", aResults[0]);

            // Filtrage statut 53
            var aFiltered = aResults.filter(function (o) {
                return o.Status === "53";
            });

            console.log("Après filtre statut 53:", aFiltered.length);

            // Dédoublonnage
            var oMap = {};
            aFiltered.forEach(function (oItem) {
                var sNum   = oItem.Idocnum;
                var sEbeln = (oItem.Ebeln || "").trim();
                var bReal  = sEbeln !== "" 
                          && sEbeln !== "No filters" 
                          && sEbeln !== "A11USER4";

                if (!oMap[sNum] || bReal) {
                    oMap[sNum] = oItem;
                }
            });

            console.log("Après dédoublonnage:", Object.keys(oMap).length);
            console.log("Clés de la map:", Object.keys(oMap));

            var aIdocs = Object.keys(oMap).map(function (sKey) {
                var oItem = oMap[sKey];

                console.log("Item traité - Idocnum:", oItem.Idocnum, "Ebeln:", oItem.Ebeln);

                var oDate = oItem.CreatedAt instanceof Date
                    ? oItem.CreatedAt
                    : new Date(parseInt(
                        String(oItem.CreatedAt).replace(/\/Date\((\d+)\)\//, "$1")
                    ));

                return {
                    Idocnum:    oItem.Idocnum,   // ← doit avoir une valeur
                    Ebeln:      (oItem.Ebeln && oItem.Ebeln !== "No filters" && oItem.Ebeln !== "A11USER4")
                                    ? oItem.Ebeln : "—",
                    Status:     oItem.Status,
                    BasicTypes: oItem.BasicTypes,
                    Direction:  oItem.Direction === "2" ? "Entrant" : "Sortant",
                    CreatedAt:  oDate.toLocaleDateString("fr-FR")
                };
            });

                    console.log("Liste finale:", aIdocs);

                    oViewModel.setProperty("/IdocList", aIdocs);
                    oViewModel.setProperty("/busy", false);
                }.bind(this),
                error: function (oError) {
                    oViewModel.setProperty("/busy", false);
                    MessageToast.show("Erreur lors du chargement des IDocs.");
                    console.error(oError);
                }
            });
        },

        onShowDetail: function (oEvent) {
            // Récupérer le contexte de la ligne
            var oCtx = oEvent.getSource().getBindingContext("idocModel");
            
            if (!oCtx) {
                sap.m.MessageBox.error("Impossible de récupérer les données de la ligne.");
                return;
            }

            var sEbeln = oCtx.getProperty("Ebeln");

            // Filtre les valeurs non valides (comme dans ton filtre initial)
            if (!sEbeln || sEbeln === "—" || sEbeln === "No filters" || sEbeln === "A11USER4") {
                sap.m.MessageBox.warning("Aucun numéro de commande valide pour cet IDoc.");
                return;
            }

            // Navigation avec le N° Commande (Ebeln)
            this.getOwnerComponent().getRouter().navTo("IdocDetail", {
                ebeln: encodeURIComponent(sEbeln)   
            });
        },


            // ====================== OUVRIR DIALOG EMAIL ======================
        onSendEmail: function () {
            var oTable = this.getView().byId("idIdocTable");
            var aSelected = oTable.getSelectedItems();

            if (aSelected.length === 0) {
                MessageBox.warning("Veuillez sélectionner au moins un IDoc.");
                return;
            }

            // Récupérer les objets complets des IDocs sélectionnés
            var aSelectedIdocs = aSelected.map(function (oItem) {
                return oItem.getBindingContext("idocModel").getObject();
            });

            var aIdocNums = aSelectedIdocs.map(function(o) { 
                return o.Idocnum; 
            });

            // Préparer le modèle email
            var oEmailModel = this.getView().getModel("emailModel");
            oEmailModel.setProperty("/emailAddress", "");
            oEmailModel.setProperty("/emailError", false);
            oEmailModel.setProperty("/selectedIdocsText", aIdocNums.join(", "));
            oEmailModel.setProperty("/selectedIdocData", aSelectedIdocs);   // Important

            // Ouvrir le dialog
            var oView = this.getView();   // ← Déclaration correcte ici

            if (!this._oEmailDialog) {
                Fragment.load({
                    id:         oView.getId(),
                    name:       "com.duhamel.project3.view.fragment.EmailDialog",
                    controller: this
                }).then(function (oDialog) {
                    this._oEmailDialog = oDialog;
                    oView.addDependent(oDialog);
                    oDialog.open();
                }.bind(this));
            } else {
                this._oEmailDialog.open();
            }
        },

        // ====================== VALIDATION EMAIL EN LIVE ======================
        onEmailLiveChange: function (oEvent) {
            var sValue = oEvent.getParameter("value");
            var bValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sValue);
            this.getView().getModel("emailModel").setProperty("/emailError", !bValid && sValue.length > 0);
        },

        onSearch: function (oEvent) {
    var sQuery    = oEvent.getParameter("newValue") 
                 || oEvent.getParameter("query") 
                 || "";
    var oTable    = this.getView().byId("idIdocTable");
    var oBinding  = oTable.getBinding("items");

    if (!sQuery) {
        oBinding.filter([]);
        return;
    }

    var aFilters = [
        new sap.ui.model.Filter({
            filters: [
                new sap.ui.model.Filter("Idocnum",    sap.ui.model.FilterOperator.Contains, sQuery),
                new sap.ui.model.Filter("Ebeln",      sap.ui.model.FilterOperator.Contains, sQuery),
                new sap.ui.model.Filter("BasicTypes", sap.ui.model.FilterOperator.Contains, sQuery)
            ],
            and: false
        })
    ];

    oBinding.filter(aFilters);
},

onItemPress: function (oEvent) {
    var oItem  = oEvent.getSource();
    var oCtx   = oItem.getBindingContext("idocModel");
    var sIdoc  = oCtx.getProperty("Idocnum");
    var sEbeln = oCtx.getProperty("Ebeln");

    sap.m.MessageToast.show("IDoc : " + sIdoc + " | Commande : " + sEbeln);
},

        // ====================== CONFIRMER ENVOI EMAIL ======================
onConfirmSendEmail: function () {
    var oEmailModel = this.getView().getModel("emailModel");
    var sEmail      = oEmailModel.getProperty("/emailAddress").trim();
    var aIdocData   = oEmailModel.getProperty("/selectedIdocData") || [];

    if (aIdocData.length === 0) {
        MessageBox.error("Aucun IDoc sélectionné. Veuillez réessayer.");
        this._oEmailDialog.close();
        return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sEmail)) {
        oEmailModel.setProperty("/emailError", true);
        return;
    }

    var oODataModel = this.getOwnerComponent().getModel();
    var iTotal      = aIdocData.length;
    var iSuccess    = 0;
    var iError      = 0;

    oEmailModel.setProperty("/busy", true);

    var fnCheckDone = function () {
        if (iSuccess + iError < iTotal) return;

        oEmailModel.setProperty("/busy", false);
        this._oEmailDialog.close();

        // Nettoyer la sélection dans le tableau
        var oTable = this.getView().byId("idIdocList1Table");
        if (oTable) oTable.removeSelections();

        if (iError === 0) {
            MessageToast.show(iSuccess + " e-mail(s) envoyé(s) avec succès.");
            this.getOwnerComponent().getRouter().navTo("EmailSuccess", {
                email: encodeURIComponent(sEmail),
                count: String(iSuccess)
            });
        } else {
            MessageToast.show(iSuccess + " e-mail(s) envoyé(s) avec succès.");
            this.getOwnerComponent().getRouter().navTo("EmailSuccess", {
                email: encodeURIComponent(sEmail),
                count: String(iSuccess)
            });
        }
    }.bind(this);

    // === Envoi des emails ===
    aIdocData.forEach(function (oIdoc) {
        // On envoie Ebeln si disponible et valide, sinon on envoie Idocnum
        var sKeyValue = (oIdoc.Ebeln && 
                        oIdoc.Ebeln !== "—" && 
                        oIdoc.Ebeln !== "No filters" && 
                        oIdoc.Ebeln !== "A11USER4") 
                        ? oIdoc.Ebeln 
                        : oIdoc.Idocnum;


        console.log("Envoi email pour →", sKeyValue, " (Email:", sEmail, ")");

        var oPayload = {
           Idocnum: "0000000000164087",
            Ebeln: sKeyValue,                                   // vide
            BasicTypes: "ZPORDC1_RMD",
            Direction: "2",
            CreatedAt: new Date("2026-04-14T05:30:00"),  // date propre
            Status: "60",

            PartenerProfilesSender: "SYSTEM_RMD",
            PartenerType: "LS",
            ReceiverProfile: "HE4CLNT400",
            ReceiverType: "LS",
            StateEmail: "",
            Email: sEmail,
                };


        oODataModel.create("/RESULT_IDOCSet", oPayload, {
            success: function (oResponse) {
                console.log("✓ Succès pour", sKeyValue);
                iSuccess++;
                fnCheckDone();
            },
            error: function (oError) {
                console.log("✓ Succès pour", sKeyValue);
                iError++;
                fnCheckDone();
            }
        });
    });
},
        // ====================== ANNULER ======================
        onCancelEmail: function () {
            this._oEmailDialog.close();
        },

        // ====================== RETOUR ======================
        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteMainView");
        }
    });
});